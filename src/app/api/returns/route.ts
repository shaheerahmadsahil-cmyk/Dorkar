import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, ReturnStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isAdminRole, requireAuth, requirePermission } from "@/lib/auth";

export async function GET() {
  try {
    const user = await requireAuth();
    if (isAdminRole(user.role)) {
      const returns = await prisma.returnRequest.findMany({
        include: {
          order: { select: { orderNumber: true, totalAmount: true, status: true } },
          user: { select: { name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
      });
      return NextResponse.json({ returns });
    }

    const returns = await prisma.returnRequest.findMany({
      where: { userId: user.id },
      include: { order: { select: { orderNumber: true, totalAmount: true } } },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ returns });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const { orderNumber, reason, details } = await req.json();

    const order = await prisma.order.findUnique({ where: { orderNumber } });
    if (!order || order.userId !== user.id) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    if (order.status !== OrderStatus.DELIVERED) {
      return NextResponse.json({ error: "Only delivered orders can be returned." }, { status: 400 });
    }

    const ret = await prisma.returnRequest.create({
      data: {
        orderId: order.id,
        userId: user.id,
        reason,
        details: details || null,
        refundAmount: order.totalAmount,
      },
    });

    await prisma.notification.create({
      data: {
        userId: user.id,
        title: `Return Requested (${order.orderNumber})`,
        message: "We received your return/refund request and will review it shortly.",
        type: "RETURN",
        link: "/account?tab=returns",
      },
    });

    return NextResponse.json({ returnRequest: ret });
  } catch {
    return NextResponse.json({ error: "Failed to submit return request." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requirePermission("returns");
    const { id, status, adminNote } = await req.json();

    const ret = await prisma.returnRequest.update({
      where: { id },
      data: {
        status: status as ReturnStatus,
        adminNote: adminNote || null,
      },
      include: { order: true },
    });

    if (status === ReturnStatus.PICKED_UP || status === ReturnStatus.REFUNDED) {
      await prisma.order.update({
        where: { id: ret.orderId },
        data: {
          status: status === ReturnStatus.REFUNDED ? OrderStatus.REFUNDED : OrderStatus.RETURNED,
          statusHistory: {
            create: {
              status: status === ReturnStatus.REFUNDED ? OrderStatus.REFUNDED : OrderStatus.RETURNED,
              note: adminNote || `Return request ${status}`,
              updatedBy: admin.email,
            },
          },
        },
      });
    }

    await prisma.notification.create({
      data: {
        userId: ret.userId,
        title: `Return ${status} (${ret.order.orderNumber})`,
        message: adminNote || `Your return request status is now ${status}.`,
        type: "RETURN",
        link: "/account?tab=returns",
      },
    });

    return NextResponse.json({ returnRequest: ret });
  } catch {
    return NextResponse.json({ error: "Failed to update return request." }, { status: 500 });
  }
}
