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

  const master = await prisma.masterCheckout.findUnique({
    where: { checkoutNumber: orderNumber },
    include: { orders: true },
  });
  const fallbackOrder = !master
    ? await prisma.order.findUnique({ where: { orderNumber } })
    : null;

  const expectedAmount = master ? master.totalAmount : fallbackOrder?.totalAmount ?? 0;

  if (statusParam === "success" && valId && (master || fallbackOrder)) {
    try {
      const alreadyPaid = master
        ? master.paymentStatus === PaymentStatus.PAID
        : fallbackOrder?.paymentStatus === PaymentStatus.PAID;

      if (!alreadyPaid) {
        const verified = await validateSslCommerzTransaction(valId);
        const verifiedAmount = Number(verified.amount);
        if (
          (verified.status === "VALID" || verified.status === "VALIDATED") &&
          verified.tran_id === orderNumber &&
          verified.currency === "BDT" &&
          Math.abs(verifiedAmount - expectedAmount) <= 1
        ) {
          const ref = verified.bank_tran_id || verified.val_id;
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
                masterCheckoutId: master?.id ?? null,
                orderId: master ? null : fallbackOrder?.id ?? null,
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

            if (master) {
              await tx.masterCheckout.update({
                where: { id: master.id },
                data: { paymentStatus: PaymentStatus.PAID, paymentReference: ref },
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
                              note: "Payment verified via SSLCOMMERZ",
                              updatedBy: "SSLCOMMERZ",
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
                },
              });
            }
          });
        }
      }
    } catch (err) {
      console.error("SSLCommerz callback verify error:", err);
    }
  } else if (statusParam === "fail" || statusParam === "cancel") {
    if (master && master.paymentStatus !== PaymentStatus.PAID) {
      await prisma.$transaction(async (tx) => {
        await tx.masterCheckout.update({
          where: { id: master.id },
          data: { paymentStatus: PaymentStatus.FAILED },
        });
        await tx.order.updateMany({
          where: { masterCheckoutId: master.id, paymentStatus: { not: PaymentStatus.PAID } },
          data: { paymentStatus: PaymentStatus.FAILED },
        });
        await tx.paymentTransaction.updateMany({
          where: { tranId: orderNumber, status: { not: PaymentStatus.PAID } },
          data: { status: PaymentStatus.FAILED },
        });
      });
    } else if (fallbackOrder && fallbackOrder.paymentStatus !== PaymentStatus.PAID) {
      await prisma.order.updateMany({
        where: { orderNumber, paymentStatus: { not: PaymentStatus.PAID } },
        data: { paymentStatus: PaymentStatus.FAILED },
      });
    }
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
