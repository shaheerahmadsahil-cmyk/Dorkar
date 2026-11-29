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

    const master = await prisma.masterCheckout.findUnique({
      where: { checkoutNumber: tranId },
      include: { orders: true, paymentTransactions: true },
    });
    const fallbackOrder = !master
      ? await prisma.order.findUnique({
          where: { orderNumber: tranId },
          include: { paymentTransactions: true },
        })
      : null;

    if (!master && !fallbackOrder) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Idempotency: prevent duplicate payment processing
    const alreadyPaid = master
      ? master.paymentStatus === PaymentStatus.PAID ||
        master.paymentTransactions.some((t) => t.status === PaymentStatus.PAID)
      : fallbackOrder!.paymentStatus === PaymentStatus.PAID ||
        fallbackOrder!.paymentTransactions.some((t) => t.status === PaymentStatus.PAID);

    if (alreadyPaid) {
      return NextResponse.json({ ok: true, message: "Already processed" });
    }

    const expectedAmount = master ? master.totalAmount : fallbackOrder!.totalAmount;

    if (status !== "VALID" && status !== "VALIDATED") {
      await prisma.$transaction(async (tx) => {
        if (master) {
          await tx.masterCheckout.update({
            where: { id: master.id },
            data: { paymentStatus: PaymentStatus.FAILED },
          });
          await tx.order.updateMany({
            where: { masterCheckoutId: master.id, paymentStatus: { not: PaymentStatus.PAID } },
            data: { paymentStatus: PaymentStatus.FAILED },
          });
        } else if (fallbackOrder) {
          await tx.order.update({
            where: { id: fallbackOrder.id },
            data: { paymentStatus: PaymentStatus.FAILED },
          });
        }
        await tx.paymentTransaction.updateMany({
          where: { tranId },
          data: { status: PaymentStatus.FAILED, rawResponse: payload },
        });
      });
      return NextResponse.json({ ok: false, message: "Payment not valid" });
    }

    // Server-side validation with SSLCOMMERZ Validation API
    const verified = await validateSslCommerzTransaction(valId);
    const verifiedAmount = Number(verified.amount);

    if (
      (verified.status !== "VALID" && verified.status !== "VALIDATED") ||
      verified.tran_id !== tranId ||
      verified.currency !== "BDT" ||
      Math.abs(verifiedAmount - expectedAmount) > 1
    ) {
      await prisma.paymentTransaction.updateMany({
        where: { tranId },
        data: { status: PaymentStatus.FAILED, rawResponse: verified },
      });
      return NextResponse.json({ error: "Transaction verification mismatch" }, { status: 400 });
    }

    const ref = verified.bank_tran_id || verified.val_id;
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
          masterCheckoutId: master?.id ?? null,
          orderId: master ? null : fallbackOrder?.id ?? null,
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

      if (master) {
        await tx.masterCheckout.update({
          where: { id: master.id },
          data: {
            paymentStatus: PaymentStatus.PAID,
            paymentReference: ref,
          },
        });
        for (const child of master.orders) {
          await tx.order.update({
            where: { id: child.id },
            data: {
              paymentStatus: PaymentStatus.PAID,
              paymentReference: ref,
              status: child.status === OrderStatus.PENDING ? OrderStatus.CONFIRMED : child.status,
              ...(child.status === OrderStatus.PENDING
                ? {
                    statusHistory: {
                      create: {
                        status: OrderStatus.CONFIRMED,
                        note: "Online payment verified via SSLCOMMERZ IPN",
                        updatedBy: "SSLCOMMERZ_IPN",
                      },
                    },
                  }
                : {}),
            },
          });
        }
      } else if (fallbackOrder) {
        await tx.order.update({
          where: { id: fallbackOrder.id },
          data: {
            paymentStatus: PaymentStatus.PAID,
            paymentReference: ref,
            status: fallbackOrder.status === OrderStatus.PENDING ? OrderStatus.CONFIRMED : fallbackOrder.status,
            statusHistory: {
              create: {
                status: fallbackOrder.status === OrderStatus.PENDING ? OrderStatus.CONFIRMED : fallbackOrder.status,
                note: "Online payment verified via SSLCOMMERZ IPN",
                updatedBy: "SSLCOMMERZ_IPN",
              },
            },
          },
        });
      }
    });

    return NextResponse.json({ ok: true, message: "IPN verified and orders updated" });
  } catch (err) {
    console.error("SSLCommerz IPN error:", err);
    return NextResponse.json({ error: "IPN processing failed" }, { status: 500 });
  }
}
