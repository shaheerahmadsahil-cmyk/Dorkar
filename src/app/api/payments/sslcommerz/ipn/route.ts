import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { validateSslCommerzTransaction } from "@/lib/payments";

async function parseBody(req: NextRequest): Promise<Record<string, string>> {
  const ct = req.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    return await req.json();
  }
  const form = await req.formData();
  const obj: Record<string, string> = {};
  form.forEach((v, k) => {
    obj[k] = String(v);
  });
  return obj;
}

export async function POST(req: NextRequest) {
  try {
    const payload = await parseBody(req);
    const valId = payload.val_id;
    const tranId = payload.tran_id;
    const status = payload.status;

    if (!tranId || !valId) {
      return NextResponse.json({ error: "Missing tran_id or val_id" }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { orderNumber: tranId },
      include: { paymentTransactions: true },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Idempotency: prevent duplicate payment processing
    const alreadyPaid = order.paymentTransactions.some((t) => t.status === PaymentStatus.PAID);
    if (alreadyPaid || order.paymentStatus === PaymentStatus.PAID) {
      return NextResponse.json({ ok: true, message: "Already processed" });
    }

    if (status !== "VALID" && status !== "VALIDATED") {
      await prisma.order.update({
        where: { id: order.id },
        data: { paymentStatus: PaymentStatus.FAILED },
      });
      await prisma.paymentTransaction.updateMany({
        where: { tranId },
        data: { status: PaymentStatus.FAILED, rawResponse: payload },
      });
      return NextResponse.json({ ok: false, message: "Payment not valid" });
    }

    // Server-side validation with SSLCOMMERZ Validation API
    const verified = await validateSslCommerzTransaction(valId);
    const verifiedAmount = Number(verified.amount);

    if (
      (verified.status !== "VALID" && verified.status !== "VALIDATED") ||
      verified.tran_id !== order.orderNumber ||
      verified.currency !== "BDT" ||
      Math.abs(verifiedAmount - order.totalAmount) > 1
    ) {
      await prisma.paymentTransaction.updateMany({
        where: { tranId },
        data: { status: PaymentStatus.FAILED, rawResponse: verified },
      });
      return NextResponse.json({ error: "Transaction verification mismatch" }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.paymentTransaction.upsert({
        where: { tranId },
        update: {
          valId: verified.val_id,
          bankTranId: verified.bank_tran_id || null,
          status: PaymentStatus.PAID,
          ipnVerified: true,
          rawResponse: verified,
        },
        create: {
          orderId: order.id,
          gateway: "SSLCOMMERZ",
          tranId,
          valId: verified.val_id,
          bankTranId: verified.bank_tran_id || null,
          amount: verifiedAmount,
          currency: verified.currency,
          status: PaymentStatus.PAID,
          ipnVerified: true,
          rawResponse: verified,
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: PaymentStatus.PAID,
          paymentReference: verified.bank_tran_id || verified.val_id,
          status: order.status === OrderStatus.PENDING ? OrderStatus.CONFIRMED : order.status,
          statusHistory: {
            create: {
              status: OrderStatus.CONFIRMED,
              note: `Payment verified via SSLCOMMERZ IPN (val_id: ${verified.val_id})`,
              updatedBy: "SSLCOMMERZ IPN",
            },
          },
        },
      });

      if (order.userId) {
        await tx.notification.create({
          data: {
            userId: order.userId,
            title: `Payment Confirmed for ${order.orderNumber}`,
            message: `Your payment of ৳${order.totalAmount} was verified and your order is confirmed.`,
            type: "PAYMENT",
            link: `/track-order?orderNumber=${order.orderNumber}`,
          },
        });
      }
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("SSLCommerz IPN error:", err);
    return NextResponse.json({ error: "IPN processing error" }, { status: 500 });
  }
}
