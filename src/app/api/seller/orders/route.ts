import { NextRequest, NextResponse } from "next/server";
import { OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireSeller } from "@/lib/auth";
import { dispatchNotification } from "@/lib/notifications";
import { canTransitionOrderStatus, restoreOrderStockTx } from "@/lib/order-lifecycle";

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
  try {
    const { user, store } = await requireSeller();
    const { orderId, status, note } = await req.json();

    if (!orderId || !status || !Object.values(OrderStatus).includes(status as OrderStatus)) {
      return NextResponse.json({ error: "Valid orderId and status are required." }, { status: 400 });
    }

    const existing = await prisma.order.findFirst({
      where: { id: orderId, storeId: store.id },
      include: { user: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Order not found in your store." }, { status: 404 });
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
        include: { items: true, statusHistory: { orderBy: { createdAt: "desc" } } },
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
        message: `${store.name} updated your order status to ${String(nextStatus).replace(/_/g, " ")}.`,
        type: "ORDER",
        link: `/track-order?orderNumber=${existing.orderNumber}`,
      });
    }

    return NextResponse.json({ order });
  } catch {
    return NextResponse.json({ error: "Failed to update order." }, { status: 500 });
  }
}
