import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { canTransitionOrderStatus, restoreOrderStockTx } from "@/lib/order-lifecycle";

export async function GET() {
  try {
    await requirePermission("orders");
    const orders = await prisma.order.findMany({
      include: {
        items: true,
        store: { select: { id: true, name: true, slug: true } },
        masterCheckout: {
          select: {
            id: true,
            checkoutNumber: true,
            totalAmount: true,
            paymentStatus: true,
            paymentMethod: true,
          },
        },
        paymentTransactions: { orderBy: { createdAt: "desc" } },
        statusHistory: { orderBy: { createdAt: "desc" } },
        courierShipments: { orderBy: { createdAt: "desc" } },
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
    const admin = await requirePermission("orders");
    const { orderId, status, paymentStatus, note } = await req.json();
    if (!orderId) return NextResponse.json({ error: "Order ID required." }, { status: 400 });

    const existing = await prisma.order.findUnique({ where: { id: orderId } });
    if (!existing) return NextResponse.json({ error: "Order not found." }, { status: 404 });

    if (status) {
      if (!Object.values(OrderStatus).includes(status as OrderStatus)) {
        return NextResponse.json({ error: "Invalid order status." }, { status: 400 });
      }
      const transition = canTransitionOrderStatus(existing.status, status as OrderStatus, "ADMIN");
      if (!transition.ok) {
        return NextResponse.json({ error: transition.error }, { status: 400 });
      }
    }

    if (paymentStatus && !Object.values(PaymentStatus).includes(paymentStatus as PaymentStatus)) {
      return NextResponse.json({ error: "Invalid payment status." }, { status: 400 });
    }

    const nextStatus = status ? (status as OrderStatus) : undefined;
    const nextPaymentStatus = paymentStatus ? (paymentStatus as PaymentStatus) : undefined;

    const order = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id: orderId },
        data: {
          ...(nextStatus ? { status: nextStatus } : {}),
          ...(nextStatus === OrderStatus.DELIVERED && !existing.deliveredAt ? { deliveredAt: new Date() } : {}),
          ...(nextPaymentStatus ? { paymentStatus: nextPaymentStatus } : {}),
          ...(nextStatus && nextStatus !== existing.status
            ? {
                statusHistory: {
                  create: {
                    status: nextStatus,
                    note: note || `Status updated to ${nextStatus}`,
                    updatedBy: admin.email,
                  },
                },
              }
            : {}),
        },
        include: { items: true, statusHistory: { orderBy: { createdAt: "asc" } } },
      });

      if (nextStatus === OrderStatus.DELIVERED) {
        await tx.sellerTransaction.updateMany({
          where: { orderId: existing.id, status: "PENDING" },
          data: { status: "AVAILABLE" },
        });
      } else if (
        nextStatus === OrderStatus.CANCELLED ||
        nextStatus === OrderStatus.RETURNED ||
        nextStatus === OrderStatus.REFUNDED ||
        nextPaymentStatus === PaymentStatus.REFUNDED
      ) {
        await restoreOrderStockTx(tx, existing.id);
        await tx.sellerTransaction.updateMany({
          where: { orderId: existing.id },
          data: { status: "REVERSED" },
        });
      }

      return updated;
    });

    if (order.userId && nextStatus && nextStatus !== existing.status) {
      await prisma.notification.create({
        data: {
          userId: order.userId,
          title: `Order ${order.orderNumber} — ${nextStatus.replace(/_/g, " ")}`,
          message: note || `Your order status has been updated to ${nextStatus.replace(/_/g, " ")}.`,
          type: "ORDER",
          link: `/track-order?orderNumber=${order.orderNumber}`,
        },
      });
    }

    return NextResponse.json({ order });
  } catch {
    return NextResponse.json({ error: "Failed to update order." }, { status: 500 });
  }
}
