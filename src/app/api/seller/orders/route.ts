import { NextRequest, NextResponse } from "next/server";
import { OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireSeller } from "@/lib/auth";
import { dispatchNotification } from "@/lib/notifications";

export async function GET() {
  try {
    const { store } = await requireSeller();
    const orders = await prisma.order.findMany({
      where: { storeId: store.id },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: "desc" } },
        courierShipments: true,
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

    const existing = await prisma.order.findFirst({
      where: { id: orderId, storeId: store.id },
      include: { user: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Order not found in your store." }, { status: 404 });
    }

    const order = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id: existing.id },
        data: {
          status: status as OrderStatus,
          statusHistory: {
            create: {
              status: status as OrderStatus,
              note: note || `Updated by seller (${store.name})`,
              updatedBy: user.email,
            },
          },
        },
        include: { items: true },
      });

      // When delivered, release seller transaction from PENDING -> AVAILABLE
      if (status === OrderStatus.DELIVERED) {
        await tx.sellerTransaction.updateMany({
          where: { orderId: existing.id, status: "PENDING" },
          data: { status: "AVAILABLE" },
        });
      } else if (status === OrderStatus.CANCELLED || status === OrderStatus.REFUNDED) {
        await tx.sellerTransaction.updateMany({
          where: { orderId: existing.id },
          data: { status: "REVERSED" },
        });
      }

      return updated;
    });

    if (existing.userId) {
      await dispatchNotification({
        userId: existing.userId,
        email: existing.customerEmail || existing.user?.email,
        phone: existing.customerPhone,
        title: `Order ${existing.orderNumber} — ${String(status).replace(/_/g, " ")}`,
        message: `${store.name} updated your order status to ${String(status).replace(/_/g, " ")}.`,
        type: "ORDER",
        link: `/track-order?orderNumber=${existing.orderNumber}`,
      });
    }

    return NextResponse.json({ order });
  } catch {
    return NextResponse.json({ error: "Failed to update order." }, { status: 500 });
  }
}
