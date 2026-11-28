import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  try {
    await requireAdmin();
    const orders = await prisma.order.findMany({
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: "desc" } },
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
    const admin = await requireAdmin();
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

    return NextResponse.json({ order });
  } catch {
    return NextResponse.json({ error: "Failed to update order." }, { status: 500 });
  }
}
