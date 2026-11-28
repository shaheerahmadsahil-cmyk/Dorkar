import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { validateSslCommerzTransaction } from "@/lib/payments";

async function handleCallback(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const statusParam = sp.get("status") || "fail";
  const orderNumber = sp.get("order") || "";
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;

  if (!orderNumber) {
    return NextResponse.redirect(`${appUrl}/track-order`);
  }

  let valId = sp.get("val_id") || "";
  if (req.method === "POST") {
    try {
      const form = await req.formData();
      valId = String(form.get("val_id") || valId);
    } catch {
      // ignore
    }
  }

  if (statusParam === "success" && valId) {
    try {
      const order = await prisma.order.findUnique({ where: { orderNumber } });
      if (order && order.paymentStatus !== PaymentStatus.PAID) {
        const verified = await validateSslCommerzTransaction(valId);
        const verifiedAmount = Number(verified.amount);
        if (
          (verified.status === "VALID" || verified.status === "VALIDATED") &&
          verified.tran_id === order.orderNumber &&
          verified.currency === "BDT" &&
          Math.abs(verifiedAmount - order.totalAmount) <= 1
        ) {
          await prisma.$transaction(async (tx) => {
            await tx.paymentTransaction.upsert({
              where: { tranId: orderNumber },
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
                tranId: orderNumber,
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
              },
            });
          });
        }
      }
    } catch (err) {
      console.error("SSLCommerz callback verify error:", err);
    }
  } else if (statusParam === "fail" || statusParam === "cancel") {
    await prisma.order.updateMany({
      where: { orderNumber, paymentStatus: { not: PaymentStatus.PAID } },
      data: { paymentStatus: PaymentStatus.FAILED },
    });
  }

  return NextResponse.redirect(
    `${appUrl}/track-order?orderNumber=${encodeURIComponent(orderNumber)}&placed=1`
  );
}

export async function GET(req: NextRequest) {
  return handleCallback(req);
}

export async function POST(req: NextRequest) {
  return handleCallback(req);
}
