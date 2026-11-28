import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { OrderStatus, PaymentMethod, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCartSessionId, getCurrentUser } from "@/lib/auth";
import { initiateOnlinePayment } from "@/lib/payments";
import { checkRateLimit } from "@/lib/rate-limit";
import { dispatchNotification } from "@/lib/notifications";

const checkoutSchema = z.object({
  customerName: z.string().min(2),
  customerPhone: z.string().min(10).max(20),
  customerEmail: z.string().email().optional().or(z.literal("")),
  district: z.string().min(2),
  city: z.string().min(2),
  area: z.string().min(2),
  deliveryAddress: z.string().min(5),
  deliveryInstructions: z.string().max(300).optional(),
  deliverySlot: z.string().min(3),
  paymentMethod: z.nativeEnum(PaymentMethod),
  couponCode: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const orderNumber = req.nextUrl.searchParams.get("orderNumber")?.trim();
    const user = await getCurrentUser();

    if (orderNumber) {
      const order = await prisma.order.findUnique({
        where: { orderNumber },
        include: {
          items: true,
          store: { select: { name: true, slug: true } },
          statusHistory: { orderBy: { createdAt: "asc" } },
          courierShipments: { orderBy: { createdAt: "desc" } },
          paymentTransactions: { orderBy: { createdAt: "desc" } },
        },
      });
      if (!order) {
        return NextResponse.json({ error: "Order not found." }, { status: 404 });
      }
      return NextResponse.json({ order });
    }

    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const orders = await prisma.order.findMany({
      where: { userId: user.id },
      include: {
        items: true,
        store: { select: { name: true, slug: true } },
        statusHistory: { orderBy: { createdAt: "asc" } },
        courierShipments: { orderBy: { createdAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ orders });
  } catch {
    return NextResponse.json({ error: "Failed to load orders." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    if (!checkRateLimit(`checkout:${ip}`, 15, 60_000)) {
      return NextResponse.json({ error: "Too many checkout attempts. Please wait a minute." }, { status: 429 });
    }

    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Please complete all required checkout fields." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const user = await getCurrentUser();
    const sessionId = await getCartSessionId();

    if (!user && !sessionId) {
      return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
    }

    const cartItems = await prisma.cartItem.findMany({
      where: user ? { userId: user.id } : { sessionId: sessionId! },
      include: {
        product: {
          include: {
            store: { include: { owner: true } },
            category: { select: { commissionRate: true } },
          },
        },
      },
    });

    if (cartItems.length === 0) {
      return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
    }

    let grandSubtotal = 0;
    for (const item of cartItems) {
      if (!item.product.isActive) {
        return NextResponse.json({ error: `${item.product.name} is no longer available.` }, { status: 400 });
      }
      if (item.product.stock < item.quantity) {
        return NextResponse.json(
          { error: `Only ${item.product.stock} left in stock for ${item.product.name}.` },
          { status: 400 }
        );
      }
      if (data.paymentMethod === PaymentMethod.COD && item.product.store && !item.product.store.codEnabled) {
        return NextResponse.json(
          { error: `${item.product.store.name} accepts online payment only.` },
          { status: 400 }
        );
      }
      const unitPrice = item.product.discountPrice ?? item.product.regularPrice;
      grandSubtotal += unitPrice * item.quantity;
    }

    const areaRule = await prisma.deliveryArea.findUnique({
      where: {
        district_city_area: {
          district: data.district,
          city: data.city,
          area: data.area,
        },
      },
    });

    if (areaRule && !areaRule.codAvailable && data.paymentMethod === PaymentMethod.COD) {
      return NextResponse.json(
        { error: `Cash on Delivery is not available in ${areaRule.area}. Please select an online payment method.` },
        { status: 400 }
      );
    }

    if (areaRule && grandSubtotal < areaRule.minOrderAmount) {
      return NextResponse.json(
        { error: `Minimum order amount for ${areaRule.area} is ৳${areaRule.minOrderAmount}.` },
        { status: 400 }
      );
    }

    // Group cart items by seller storeId (multi-seller order splitting)
    const groups = new Map<string, typeof cartItems>();
    for (const item of cartItems) {
      const key = item.product.storeId || "PLATFORM";
      const list = groups.get(key) || [];
      list.push(item);
      groups.set(key, list);
    }

    // Coupon discount
    let totalDiscount = 0;
    let appliedCouponCode: string | null = null;
    if (data.couponCode && data.couponCode.trim()) {
      const coupon = await prisma.coupon.findUnique({
        where: { code: data.couponCode.trim().toUpperCase() },
      });
      if (
        coupon &&
        coupon.isActive &&
        (!coupon.expiresAt || coupon.expiresAt >= new Date()) &&
        (!coupon.usageLimit || coupon.usedCount < coupon.usageLimit) &&
        grandSubtotal >= coupon.minOrderAmount
      ) {
        if (coupon.discountType === "PERCENTAGE") {
          totalDiscount = (grandSubtotal * coupon.discountValue) / 100;
          if (coupon.maxDiscount && totalDiscount > coupon.maxDiscount) {
            totalDiscount = coupon.maxDiscount;
          }
        } else {
          totalDiscount = coupon.discountValue;
        }
        totalDiscount = Math.min(grandSubtotal, Math.round(totalDiscount));
        appliedCouponCode = coupon.code;
      }
    }

    const checkoutGroupId = `GRP-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const baseDate = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const primaryOrderNumber = `DRK-${baseDate}-${Math.floor(1000 + Math.random() * 9000)}`;

    // Compute per-seller totals
    const groupEntries = Array.from(groups.entries());
    let grandTotalPayable = 0;
    const preparedOrders = groupEntries.map(([storeKey, items], idx) => {
      const store = items[0].product.store;
      const subtotal = items.reduce((s, i) => s + (i.product.discountPrice ?? i.product.regularPrice) * i.quantity, 0);
      const shareRatio = grandSubtotal > 0 ? subtotal / grandSubtotal : 1;
      const discountAmount = Math.round(totalDiscount * shareRatio);
      const baseFee = store ? store.shippingFee : areaRule ? areaRule.deliveryCharge : 80;
      const freeMin = store ? store.freeShippingMin : areaRule ? areaRule.freeDeliveryMin : 1500;
      const deliveryCharge = subtotal >= freeMin ? 0 : baseFee;
      const totalAmount = Math.max(0, Math.round(subtotal - discountAmount + deliveryCharge));
      grandTotalPayable += totalAmount;

      // Commission calculation
      let commissionAmount = 0;
      if (store) {
        if (store.commissionType === "FIXED") {
          commissionAmount = store.commissionValue;
        } else if (store.commissionType === "PERCENTAGE" && store.commissionValue > 0) {
          commissionAmount = Math.round((subtotal * store.commissionValue) / 100);
        } else {
          const catRate = items[0].product.category?.commissionRate || 0;
          commissionAmount = Math.round((subtotal * catRate) / 100);
        }
      }

      return {
        storeKey,
        store,
        items,
        orderNumber: idx === 0 ? primaryOrderNumber : `${primaryOrderNumber}-${idx + 1}`,
        subtotal,
        discountAmount,
        deliveryCharge,
        totalAmount,
        commissionAmount,
      };
    });

    let redirectUrl: string | null = null;
    let paymentReference: string | null = null;
    let gatewayName = "COD";

    if (data.paymentMethod !== PaymentMethod.COD) {
      const paymentInit = await initiateOnlinePayment({
        method: data.paymentMethod,
        orderNumber: primaryOrderNumber,
        amount: grandTotalPayable,
        customerName: data.customerName,
        customerPhone: data.customerPhone,
        customerEmail: data.customerEmail,
        customerAddress: data.deliveryAddress,
        customerCity: data.city,
      });
      if (!paymentInit.ok) {
        return NextResponse.json({ error: paymentInit.error }, { status: 400 });
      }
      redirectUrl = paymentInit.redirectUrl;
      paymentReference = paymentInit.reference;
      gatewayName = paymentInit.gateway;
    }

    const createdOrders = await prisma.$transaction(async (tx) => {
      for (const item of cartItems) {
        await tx.product.update({
          where: { id: item.productId },
          data: {
            stock: { decrement: item.quantity },
            soldCount: { increment: item.quantity },
          },
        });
      }

      if (appliedCouponCode) {
        await tx.coupon.update({
          where: { code: appliedCouponCode },
          data: { usedCount: { increment: 1 } },
        });
      }

      const results = [];
      for (const entry of preparedOrders) {
        const created = await tx.order.create({
          data: {
            orderNumber: entry.orderNumber,
            checkoutGroupId,
            userId: user?.id ?? null,
            storeId: entry.store?.id ?? null,
            customerName: data.customerName.trim(),
            customerPhone: data.customerPhone.trim(),
            customerEmail: data.customerEmail?.trim() || null,
            district: data.district,
            city: data.city,
            area: data.area,
            deliveryAddress: data.deliveryAddress.trim(),
            deliveryInstructions: data.deliveryInstructions?.trim() || null,
            deliverySlot: data.deliverySlot,
            paymentMethod: data.paymentMethod,
            paymentStatus:
              data.paymentMethod === PaymentMethod.COD
                ? PaymentStatus.UNPAID
                : PaymentStatus.PENDING_GATEWAY,
            paymentReference,
            subtotal: entry.subtotal,
            discountAmount: entry.discountAmount,
            deliveryCharge: entry.deliveryCharge,
            totalAmount: entry.totalAmount,
            couponCode: appliedCouponCode,
            status: OrderStatus.PENDING,
            items: {
              create: entry.items.map((item) => {
                const price = item.product.discountPrice ?? item.product.regularPrice;
                return {
                  productId: item.productId,
                  productName: item.product.name,
                  productSku: item.product.sku,
                  productImage: item.product.images[0] ?? null,
                  price,
                  quantity: item.quantity,
                  total: price * item.quantity,
                };
              }),
            },
            statusHistory: {
              create: {
                status: OrderStatus.PENDING,
                note:
                  data.paymentMethod === PaymentMethod.COD
                    ? "Order placed with Cash on Delivery"
                    : `Order placed; awaiting ${gatewayName} verification`,
                updatedBy: user?.email ?? "Guest",
              },
            },
            paymentTransactions: {
              create: {
                gateway: gatewayName,
                tranId: entry.orderNumber,
                amount: entry.totalAmount,
                currency: "BDT",
                status:
                  data.paymentMethod === PaymentMethod.COD
                    ? PaymentStatus.UNPAID
                    : PaymentStatus.PENDING_GATEWAY,
              },
            },
            ...(entry.store
              ? {
                  sellerTransaction: {
                    create: {
                      storeId: entry.store.id,
                      grossAmount: entry.subtotal,
                      commissionAmount: entry.commissionAmount,
                      netAmount: Math.max(0, entry.subtotal - entry.commissionAmount),
                      status: "PENDING",
                    },
                  },
                }
              : {}),
          },
          include: { items: true },
        });
        results.push({ order: created, store: entry.store });
      }

      await tx.cartItem.deleteMany({
        where: user ? { userId: user.id } : { sessionId: sessionId! },
      });

      return results;
    });

    // Dispatch instant notifications to Customer and every Seller
    if (user) {
      await dispatchNotification({
        userId: user.id,
        email: user.email,
        phone: user.phone,
        title: `Order Placed (${primaryOrderNumber})`,
        message: `Your order of ৳${grandTotalPayable} across ${createdOrders.length} store(s) has been received.`,
        type: "ORDER",
        link: `/track-order?orderNumber=${primaryOrderNumber}`,
      });
    }

    for (const { order, store } of createdOrders) {
      if (store?.owner) {
        await dispatchNotification({
          userId: store.owner.id,
          email: store.email || store.owner.email,
          phone: store.phone || store.owner.phone,
          title: `New Order Received (${order.orderNumber})`,
          message: `${order.customerName} placed a ৳${order.totalAmount} order in ${store.name}.`,
          type: "ORDER",
          link: `/seller?tab=orders`,
        });
      }
    }

    return NextResponse.json({
      order: createdOrders[0].order,
      orders: createdOrders.map((c) => c.order),
      redirectUrl,
      message: "Order placed successfully!",
    });
  } catch (err) {
    console.error("Checkout error:", err);
    return NextResponse.json({ error: "Checkout failed. Please try again." }, { status: 500 });
  }
}
