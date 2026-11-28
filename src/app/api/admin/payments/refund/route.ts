import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { refundSslCommerzTransaction } from "@/lib/payments";

export async function GET() {
  try {
    await requirePermission("payments");
    const transactions = await prisma.paymentTransaction.findMany({
      include: {
        order: {
          select: { orderNumber: true, customerName: true, paymentMethod: true, status: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ transactions });
  } catch (err) {
    const code = err instanceof Error && err.message === "FORBIDDEN" ? 403 : 401;
    return NextResponse.json({ error: "Access denied" }, { status: code });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requirePermission("payments");
    const { transactionId, refundAmount, reason } = await req.json();

    const txRecord = await prisma.paymentTransaction.findUnique({
      where: { id: transactionId },
      include: { order: true },
    });
    if (!txRecord) {
      return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
    }
    if (txRecord.status !== PaymentStatus.PAID) {
      return NextResponse.json({ error: "Only PAID transactions can be refunded." }, { status: 400 });
    }

    const amount = Number(refundAmount || txRecord.amount);
    if (amount <= 0 || amount > txRecord.amount) {
      return NextResponse.json({ error: "Invalid refund amount." }, { status: 400 });
    }

    let refundRefId = `MANUAL-REF-${Date.now()}`;
    if (txRecord.gateway === "SSLCOMMERZ" && txRecord.bankTranId) {
      const gwRefund = await refundSslCommerzTransaction({
        bankTranId: txRecord.bankTranId,
        refundAmount: amount,
        refundRemarks: reason || "Customer refund",
        refeId: `REF-${txRecord.order.orderNumber}`,
      });
      if (!gwRefund.ok) {
        return NextResponse.json({ error: gwRefund.error }, { status: 400 });
      }
      refundRefId = gwRefund.refundRefId;
    }

    await prisma.$transaction(async (tx) => {
      await tx.paymentTransaction.update({
        where: { id: txRecord.id },
        data: {
          status: PaymentStatus.REFUNDED,
          refundRefId,
          refundAmount: amount,
        },
      });
      await tx.order.update({
        where: { id: txRecord.orderId },
        data: {
          paymentStatus: PaymentStatus.REFUNDED,
          status: OrderStatus.REFUNDED,
          statusHistory: {
            create: {
              status: OrderStatus.REFUNDED,
              note: `Refunded ৳${amount} (Ref: ${refundRefId})`,
              updatedBy: admin.email,
            },
          },
        },
      });
      if (txRecord.order.userId) {
        await tx.notification.create({
          data: {
            userId: txRecord.order.userId,
            title: `Refund Processed (${txRecord.order.orderNumber})`,
            message: `৳${amount} has been refunded for your order.`,
            type: "PAYMENT",
            link: `/track-order?orderNumber=${txRecord.order.orderNumber}`,
          },
        });
      }
    });

    return NextResponse.json({ ok: true, refundRefId });
  } catch (err) {
    console.error("Refund error:", err);
    return NextResponse.json({ error: "Refund failed." }, { status: 500 });
  }
}
