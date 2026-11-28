import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";

export async function GET() {
  try {
    await requirePermission("orders");
    const orders = await prisma.order.findMany({
      include: {
        items: true,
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

    const updateData: { status?: OrderStatus; paymentStatus?: PaymentStatus } = {};
    if (status) updateData.status = status as OrderStatus;
    if (paymentStatus) updateData.paymentStatus = paymentStatus as PaymentStatus;

    const order = await prisma.order.update({
      where: { id: orderId },
      data: {
        ...updateData,
        ...(status && status !== existing.status
          ? {
              statusHistory: {
                create: {
                  status: status as OrderStatus,
                  note: note || `Status updated to ${status}`,
                  updatedBy: admin.email,
                },
              },
            }
          : {}),
      },
      include: { items: true, statusHistory: { orderBy: { createdAt: "asc" } } },
    });

    if (order.userId && status && status !== existing.status) {
      await prisma.notification.create({
        data: {
          userId: order.userId,
          title: `Order ${order.orderNumber} — ${status.replace(/_/g, " ")}`,
          message: note || `Your order status has been updated to ${status.replace(/_/g, " ")}.`,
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
