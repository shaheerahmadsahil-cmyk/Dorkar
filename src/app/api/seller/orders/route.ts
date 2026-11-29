import { NextRequest, NextResponse } from "next/server";
import {
  DeliveryConfirmationMethod,
  DeliveryConfirmationStatus,
  OrderStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireSeller } from "@/lib/auth";
import { dispatchNotification } from "@/lib/notifications";
import { canTransitionOrderStatus, restoreOrderStockTx } from "@/lib/order-lifecycle";
import { logAudit } from "@/lib/audit";

export async function GET() {
  try {
    const { store } = await requireSeller();
    const orders = await prisma.order.findMany({
      where: { storeId: store.id },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: "desc" } },
        courierShipments: true,
        sellerTransaction: true,
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ orders });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function PATCH(req: NextRequest) {
  let user;
  let store;
  try {
    const auth = await requireSeller();
    user = auth.user;
    store = auth.store;
  } catch (err) {
    const code = err instanceof Error && err.message === "FORBIDDEN" ? 403 : 401;
    return NextResponse.json({ error: "Unauthorized" }, { status: code });
  }

  try {
    const body = await req.json();
    const { orderId, action, status, note, verbalConfirmed, callNote } = body;

    if (!orderId) {
      return NextResponse.json({ error: "Order ID is required." }, { status: 400 });
    }

    const existing = await prisma.order.findUnique({
      where: { id: orderId },
      include: { user: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    if (existing.storeId !== store.id) {
      return NextResponse.json(
        { error: "Permission denied: you can only manage orders belonging to your own store." },
        { status: 403 }
      );
    }

    // Seller Phone Delivery Confirmation
    if (action === "CONFIRM_DELIVERY_PHONE") {
      if (existing.status !== OrderStatus.DELIVERED) {
        return NextResponse.json(
          { error: "Order must be marked Delivered before phone confirmation." },
          { status: 400 }
        );
      }
      if (verbalConfirmed !== true) {
        return NextResponse.json(
          { error: "You must explicitly confirm that the customer verbally confirmed receiving the product by phone." },
          { status: 400 }
        );
      }
      if (existing.deliveryConfirmationStatus !== DeliveryConfirmationStatus.PENDING) {
        return NextResponse.json(
          { error: "Delivery has already been confirmed for this order." },
          { status: 409 }
        );
      }

      const confirmedAt = new Date();
      const trimmedCallNote = typeof callNote === "string" && callNote.trim() ? callNote.trim() : null;

      const updated = await prisma.$transaction(async (tx) => {
        const claimed = await tx.order.updateMany({
          where: {
            id: existing.id,
            storeId: store.id,
            deliveryConfirmationStatus: DeliveryConfirmationStatus.PENDING,
          },
          data: {
            deliveryConfirmationStatus: DeliveryConfirmationStatus.SELLER_CONFIRMED,
            deliveryConfirmedAt: confirmedAt,
            deliveryConfirmationMethod: DeliveryConfirmationMethod.SELLER_PHONE,
            deliveryConfirmedBy: user.id,
            sellerCallNote: trimmedCallNote,
          },
        });
        if (claimed.count === 0) {
          throw new Error("ALREADY_CONFIRMED");
        }

        await tx.orderStatusHistory.create({
          data: {
            orderId: existing.id,
            status: OrderStatus.DELIVERED,
            note: trimmedCallNote
              ? `Delivery confirmed by seller (${store.name}) via phone verification. Note: ${trimmedCallNote}`
              : `Delivery confirmed by seller (${store.name}) via phone verification`,
            updatedBy: user.email,
          },
        });

        return tx.order.findUnique({
          where: { id: existing.id },
          include: { items: true, statusHistory: { orderBy: { createdAt: "desc" } }, sellerTransaction: true },
        });
      });

      await logAudit({
        userId: user.id,
        action: "DELIVERY_CONFIRMED_SELLER_PHONE",
        entity: "Order",
        entityId: existing.id,
        details: {
          orderNumber: existing.orderNumber,
          customerId: existing.userId,
          sellerId: user.id,
          storeId: store.id,
          method: DeliveryConfirmationMethod.SELLER_PHONE,
          sellerCallNote: trimmedCallNote,
          confirmedAt: confirmedAt.toISOString(),
        },
      });

      if (existing.userId) {
        await dispatchNotification({
          userId: existing.userId,
          email: existing.customerEmail || existing.user?.email,
          title: `Delivery Confirmed by Seller (${existing.orderNumber})`,
          message: `${store.name} recorded your phone confirmation that order ${existing.orderNumber} was delivered.`,
          type: "ORDER",
          orderId: existing.id,
          idempotencyKey: `delivery-confirm-cust:${existing.id}`,
          link: `/account?tab=orders`,
        });
      }

      const admins = await prisma.user.findMany({
        where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, isActive: true },
        select: { id: true },
      });
      for (const adm of admins) {
        await dispatchNotification({
          userId: adm.id,
          title: `Seller Phone Delivery Confirmed (${existing.orderNumber})`,
          message: `${store.name} confirmed delivery by phone for ${existing.orderNumber}.`,
          type: "ORDER",
          orderId: existing.id,
          idempotencyKey: `delivery-confirm-admin-phone:${existing.id}:${adm.id}`,
          link: `/admin`,
        });
      }

      return NextResponse.json({
        order: updated,
        message: "Delivery confirmed via seller phone verification.",
      });
    }

    if (!status || !Object.values(OrderStatus).includes(status as OrderStatus)) {
      return NextResponse.json({ error: "Valid orderId and status are required." }, { status: 400 });
    }

    const nextStatus = status as OrderStatus;
    const transition = canTransitionOrderStatus(existing.status, nextStatus, "SELLER");
    if (!transition.ok) {
      return NextResponse.json({ error: transition.error }, { status: 400 });
    }

    const order = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id: existing.id },
        data: {
          status: nextStatus,
          ...(nextStatus === OrderStatus.DELIVERED && !existing.deliveredAt ? { deliveredAt: new Date() } : {}),
          ...(nextStatus !== existing.status
            ? {
                statusHistory: {
                  create: {
                    status: nextStatus,
                    note: note || `Updated by seller (${store.name})`,
                    updatedBy: user.email,
                  },
                },
              }
            : {}),
        },
        include: { items: true, statusHistory: { orderBy: { createdAt: "desc" } }, sellerTransaction: true },
      });

      if (nextStatus === OrderStatus.DELIVERED) {
        await tx.sellerTransaction.updateMany({
          where: { orderId: existing.id, status: "PENDING" },
          data: { status: "AVAILABLE" },
        });
      } else if (nextStatus === OrderStatus.CANCELLED) {
        await restoreOrderStockTx(tx, existing.id);
        await tx.sellerTransaction.updateMany({
          where: { orderId: existing.id },
          data: { status: "REVERSED" },
        });
      }

      return updated;
    });

    if (existing.userId && nextStatus !== existing.status) {
      await dispatchNotification({
        userId: existing.userId,
        email: existing.customerEmail || existing.user?.email,
        phone: existing.customerPhone,
        title: `Order ${existing.orderNumber} — ${String(nextStatus).replace(/_/g, " ")}`,
        message:
          nextStatus === OrderStatus.DELIVERED
            ? `Your order ${existing.orderNumber} has been marked Delivered. Please confirm receipt in My Orders.`
            : `${store.name} updated your order status to ${String(nextStatus).replace(/_/g, " ")}.`,
        type: "ORDER",
        link: nextStatus === OrderStatus.DELIVERED ? `/account?tab=orders` : `/track-order?orderNumber=${existing.orderNumber}`,
      });
    }

    return NextResponse.json({ order });
  } catch (err) {
    if (err instanceof Error && err.message === "ALREADY_CONFIRMED") {
      return NextResponse.json({ error: "Delivery has already been confirmed." }, { status: 409 });
    }
    console.error("Seller order PATCH error:", err);
    return NextResponse.json({ error: "Failed to update order." }, { status: 500 });
  }
}
