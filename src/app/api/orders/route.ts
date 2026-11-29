import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import {
  DeliveryConfirmationMethod,
  DeliveryConfirmationStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@prisma/client";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { getCartSessionId, getCurrentUser, isAdminRole } from "@/lib/auth";
import { initiateOnlinePayment } from "@/lib/payments";
import { checkRateLimit } from "@/lib/rate-limit";
import { dispatchNotification } from "@/lib/notifications";
import { canTransitionOrderStatus, restoreOrderStockTx } from "@/lib/order-lifecycle";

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
  idempotencyKey: z.string().max(100).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const orderNumber = req.nextUrl.searchParams.get("orderNumber")?.trim();
    const phoneParam = req.nextUrl.searchParams.get("phone")?.replace(/\D/g, "") || "";
    const user = await getCurrentUser();

    if (orderNumber) {
      const order = await prisma.order.findUnique({
        where: { orderNumber },
        include: {
          items: true,
          store: { select: { id: true, name: true, slug: true, ownerId: true } },
          statusHistory: { orderBy: { createdAt: "asc" } },
          courierShipments: { orderBy: { createdAt: "desc" } },
          paymentTransactions: { orderBy: { createdAt: "desc" } },
          masterCheckout: {
            include: {
              orders: {
                select: {
                  id: true,
                  orderNumber: true,
                  status: true,
                  paymentStatus: true,
                  subtotal: true,
                  discountAmount: true,
                  deliveryCharge: true,
                  totalAmount: true,
                  store: { select: { name: true, slug: true } },
                  items: true,
                },
                orderBy: { createdAt: "asc" },
              },
              paymentTransactions: { orderBy: { createdAt: "desc" } },
            },
          },
        },
      });
      if (!order) {
        return NextResponse.json({ error: "Order not found." }, { status: 404 });
      }

      const isAdmin = user ? isAdminRole(user.role) : false;
      const isOrderOwner = Boolean(user && order.userId && order.userId === user.id);
      const isStoreOwner = Boolean(user && order.store?.ownerId && order.store.ownerId === user.id);
      const orderPhoneDigits = order.customerPhone.replace(/\D/g, "");
      const phoneMatches = Boolean(
        phoneParam.length >= 6 &&
          (orderPhoneDigits === phoneParam || orderPhoneDigits.endsWith(phoneParam))
      );

      if (!isAdmin && !isOrderOwner && !isStoreOwner && !phoneMatches) {
        // Public non-PII tracking summary only
        return NextResponse.json({
          limitedView: true,
          order: {
            orderNumber: order.orderNumber,
            status: order.status,
            paymentMethod: order.paymentMethod,
            paymentStatus: order.paymentStatus,
            deliverySlot: order.deliverySlot,
            createdAt: order.createdAt,
            store: order.store ? { name: order.store.name, slug: order.store.slug } : null,
            statusHistory: order.statusHistory.map((h) => ({
              id: h.id,
              status: h.status,
              note: h.note,
              createdAt: h.createdAt,
            })),
          },
        });
      }

      return NextResponse.json({ order, limitedView: false });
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
        masterCheckout: {
          select: {
            id: true,
            checkoutNumber: true,
            totalAmount: true,
            paymentStatus: true,
            orders: {
              select: {
                id: true,
                orderNumber: true,
                status: true,
                totalAmount: true,
                store: { select: { name: true, slug: true } },
              },
            },
          },
        },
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

    // Idempotency check to prevent duplicate order submissions
    if (data.idempotencyKey) {
      const existingMaster = await prisma.masterCheckout.findUnique({
        where: { idempotencyKey: data.idempotencyKey },
        include: { orders: { include: { items: true } } },
      });
      if (existingMaster && existingMaster.orders.length > 0) {
        return NextResponse.json({
          order: existingMaster.orders[0],
          orders: existingMaster.orders,
          masterCheckout: existingMaster,
          duplicate: true,
          message: "Order already submitted.",
        });
      }
    }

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
      if (!item.product.isActive || item.product.approvalStatus !== "APPROVED") {
        return NextResponse.json({ error: `${item.product.name} is no longer available.` }, { status: 400 });
      }
      if (item.product.store && item.product.store.status !== "APPROVED") {
        return NextResponse.json({ error: `${item.product.store.name} is currently unavailable.` }, { status: 400 });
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

    // Server-side coupon validation
    let totalDiscount = 0;
    let appliedCouponCode: string | null = null;
    let couponFreeDelivery = false;
    if (data.couponCode && data.couponCode.trim()) {
      const now = new Date();
      const coupon = await prisma.coupon.findUnique({
        where: { code: data.couponCode.trim().toUpperCase() },
      });
      if (
        coupon &&
        coupon.isActive &&
        (!coupon.startsAt || coupon.startsAt <= now) &&
        (!coupon.expiresAt || coupon.expiresAt >= now) &&
        (!coupon.usageLimit || coupon.usedCount < coupon.usageLimit) &&
        grandSubtotal >= coupon.minOrderAmount
      ) {
        let withinPerUserLimit = true;
        if (coupon.perUserLimit && user) {
          const userUsedCount = await prisma.order.count({
            where: { userId: user.id, couponCode: coupon.code, status: { not: OrderStatus.CANCELLED } },
          });
          if (userUsedCount >= coupon.perUserLimit) withinPerUserLimit = false;
        }
        if (withinPerUserLimit) {
          const eligibleSubtotal = coupon.storeId
            ? cartItems
                .filter((i) => i.product.storeId === coupon.storeId)
                .reduce((s, i) => s + (i.product.discountPrice ?? i.product.regularPrice) * i.quantity, 0)
            : grandSubtotal;

          if (eligibleSubtotal > 0) {
            if (coupon.discountType === "PERCENTAGE") {
              totalDiscount = (eligibleSubtotal * coupon.discountValue) / 100;
              if (coupon.maxDiscount && totalDiscount > coupon.maxDiscount) {
                totalDiscount = coupon.maxDiscount;
              }
            } else {
              totalDiscount = coupon.discountValue;
            }
            totalDiscount = Math.min(eligibleSubtotal, Math.round(totalDiscount));
            couponFreeDelivery = coupon.isFreeDelivery;
            appliedCouponCode = coupon.code;
          }
        }
      }
    }

    const checkoutGroupId = `GRP-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const baseDate = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const primaryOrderNumber = `DRK-${baseDate}-${crypto.randomInt(1000, 9999)}`;

    // Compute per-seller totals
    const groupEntries = Array.from(groups.entries());
    let grandTotalPayable = 0;
    let grandDeliveryCharge = 0;
    let remainingDiscount = totalDiscount;

    const preparedOrders = groupEntries.map(([storeKey, items], idx) => {
      const store = items[0].product.store;
      const subtotal = items.reduce((s, i) => s + (i.product.discountPrice ?? i.product.regularPrice) * i.quantity, 0);
      const isLast = idx === groupEntries.length - 1;
      const shareRatio = grandSubtotal > 0 ? subtotal / grandSubtotal : 1;
      const discountAmount = isLast
        ? Math.min(subtotal, Math.max(0, remainingDiscount))
        : Math.min(subtotal, Math.round(totalDiscount * shareRatio));
      remainingDiscount = Math.max(0, remainingDiscount - discountAmount);

      const baseFee = store ? store.shippingFee : areaRule ? areaRule.deliveryCharge : 80;
      const freeMin = store ? store.freeShippingMin : areaRule ? areaRule.freeDeliveryMin : 1500;
      const deliveryCharge = couponFreeDelivery || subtotal >= freeMin ? 0 : baseFee;
      const totalAmount = Math.max(0, Math.round(subtotal - discountAmount + deliveryCharge));
      grandDeliveryCharge += deliveryCharge;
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

    const { masterCheckout, createdOrders } = await prisma.$transaction(async (tx) => {
      // Atomic conditional stock decrement to prevent overselling
      for (const item of cartItems) {
        const updated = await tx.product.updateMany({
          where: {
            id: item.productId,
            isActive: true,
            approvalStatus: "APPROVED",
            stock: { gte: item.quantity },
          },
          data: {
            stock: { decrement: item.quantity },
            soldCount: { increment: item.quantity },
          },
        });
        if (updated.count === 0) {
          throw new Error(`INSUFFICIENT_STOCK:${item.product.name}`);
        }
      }

      if (appliedCouponCode) {
        await tx.coupon.update({
          where: { code: appliedCouponCode },
          data: { usedCount: { increment: 1 } },
        });
      }

      const master = await tx.masterCheckout.create({
        data: {
          checkoutNumber: primaryOrderNumber,
          idempotencyKey: data.idempotencyKey || null,
          userId: user?.id ?? null,
          paymentMethod: data.paymentMethod,
          paymentStatus:
            data.paymentMethod === PaymentMethod.COD
              ? PaymentStatus.UNPAID
              : PaymentStatus.PENDING_GATEWAY,
          paymentReference,
          subtotal: grandSubtotal,
          discountAmount: totalDiscount,
          deliveryCharge: grandDeliveryCharge,
          totalAmount: grandTotalPayable,
          couponCode: appliedCouponCode,
        },
      });

      if (data.paymentMethod !== PaymentMethod.COD) {
        await tx.paymentTransaction.create({
          data: {
            masterCheckoutId: master.id,
            gateway: gatewayName,
            tranId: primaryOrderNumber,
            amount: grandTotalPayable,
            currency: "BDT",
            status: PaymentStatus.PENDING_GATEWAY,
          },
        });
      }

      const results = [];
      for (const entry of preparedOrders) {
        const created = await tx.order.create({
          data: {
            orderNumber: entry.orderNumber,
            checkoutGroupId,
            masterCheckoutId: master.id,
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
            stockDeducted: true,
            stockRestored: false,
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
            ...(data.paymentMethod === PaymentMethod.COD
              ? {
                  paymentTransactions: {
                    create: {
                      masterCheckoutId: master.id,
                      gateway: "COD",
                      tranId: entry.orderNumber,
                      amount: entry.totalAmount,
                      currency: "BDT",
                      status: PaymentStatus.UNPAID,
                    },
                  },
                }
              : {}),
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

      return { masterCheckout: master, createdOrders: results };
    });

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
          message: `Order ${order.orderNumber} for ৳${order.totalAmount} was placed in ${store.name}.`,
          pushBody: `New order ${order.orderNumber} (৳${order.totalAmount}) in ${store.name}. Tap to view.`,
          type: "ORDER",
          orderId: order.id,
          idempotencyKey: `order-new:${order.id}:${store.owner.id}`,
          link: `/seller?tab=orders&orderId=${order.id}`,
        });
      }
    }

    return NextResponse.json({
      order: createdOrders[0].order,
      orders: createdOrders.map((c) => c.order),
      masterCheckout,
      redirectUrl,
      message: "Order placed successfully!",
    });
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("INSUFFICIENT_STOCK:")) {
      const productName = err.message.split(":")[1] || "item";
      return NextResponse.json(
        { error: `Insufficient stock for ${productName}. Another customer just purchased the remaining units.` },
        { status: 409 }
      );
    }
    console.error("Checkout error:", err);
    return NextResponse.json({ error: "Checkout failed. Please try again." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { orderId, action, reason } = await req.json();
    if (!orderId || (action !== "CANCEL" && action !== "CONFIRM_DELIVERY")) {
      return NextResponse.json({ error: "Valid orderId and action are required." }, { status: 400 });
    }

    const existing = await prisma.order.findUnique({
      where: { id: orderId },
      include: { store: { include: { owner: { select: { id: true, email: true, phone: true } } } } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    if (existing.userId !== user.id) {
      return NextResponse.json({ error: "Permission denied: you can only manage your own orders." }, { status: 403 });
    }

    if (action === "CONFIRM_DELIVERY") {
      if (existing.status !== OrderStatus.DELIVERED) {
        return NextResponse.json(
          { error: "Delivery can only be confirmed after the order is marked Delivered." },
          { status: 400 }
        );
      }
      if (existing.deliveryConfirmationStatus !== DeliveryConfirmationStatus.PENDING) {
        return NextResponse.json(
          { error: "Delivery has already been confirmed for this order." },
          { status: 409 }
        );
      }

      const confirmedAt = new Date();
      const updated = await prisma.$transaction(async (tx) => {
        const claimed = await tx.order.updateMany({
          where: {
            id: existing.id,
            deliveryConfirmationStatus: DeliveryConfirmationStatus.PENDING,
          },
          data: {
            deliveryConfirmationStatus: DeliveryConfirmationStatus.CUSTOMER_CONFIRMED,
            deliveryConfirmedAt: confirmedAt,
            deliveryConfirmationMethod: DeliveryConfirmationMethod.CUSTOMER_WEBSITE,
            deliveryConfirmedBy: user.id,
          },
        });
        if (claimed.count === 0) {
          throw new Error("ALREADY_CONFIRMED");
        }

        await tx.orderStatusHistory.create({
          data: {
            orderId: existing.id,
            status: OrderStatus.DELIVERED,
            note: "Delivery confirmed by customer on website",
            updatedBy: user.email,
          },
        });

        return tx.order.findUnique({
          where: { id: existing.id },
          include: { items: true, statusHistory: { orderBy: { createdAt: "asc" } } },
        });
      });

      await logAudit({
        userId: user.id,
        action: "DELIVERY_CONFIRMED_CUSTOMER",
        entity: "Order",
        entityId: existing.id,
        details: {
          orderNumber: existing.orderNumber,
          customerId: user.id,
          storeId: existing.storeId,
          method: DeliveryConfirmationMethod.CUSTOMER_WEBSITE,
          confirmedAt: confirmedAt.toISOString(),
        },
      });

      if (existing.store?.owner) {
        await dispatchNotification({
          userId: existing.store.owner.id,
          email: existing.store.email || existing.store.owner.email,
          title: `Delivery Confirmed (${existing.orderNumber})`,
          message: `Customer confirmed receiving order ${existing.orderNumber} via website.`,
          type: "ORDER",
          orderId: existing.id,
          idempotencyKey: `delivery-confirm:${existing.id}`,
          link: `/seller?tab=orders&orderId=${existing.id}`,
        });
      }

      const admins = await prisma.user.findMany({
        where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, isActive: true },
        select: { id: true },
      });
      for (const adm of admins) {
        await dispatchNotification({
          userId: adm.id,
          title: `Customer Confirmed Delivery (${existing.orderNumber})`,
          message: `Customer confirmed receipt of ${existing.orderNumber}.`,
          type: "ORDER",
          orderId: existing.id,
          idempotencyKey: `delivery-confirm-admin:${existing.id}:${adm.id}`,
          link: `/admin`,
        });
      }

      return NextResponse.json({
        order: updated,
        message: "Thank you! Delivery confirmed successfully.",
      });
    }

    const check = canTransitionOrderStatus(existing.status, OrderStatus.CANCELLED, "CUSTOMER");
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const ord = await tx.order.update({
        where: { id: existing.id },
        data: {
          status: OrderStatus.CANCELLED,
          statusHistory: {
            create: {
              status: OrderStatus.CANCELLED,
              note: reason ? `Cancelled by customer: ${reason}` : "Cancelled by customer",
              updatedBy: user.email,
            },
          },
        },
        include: { items: true, statusHistory: { orderBy: { createdAt: "asc" } } },
      });

      await restoreOrderStockTx(tx, existing.id);

      await tx.sellerTransaction.updateMany({
        where: { orderId: existing.id },
        data: { status: "REVERSED" },
      });

      return ord;
    });

    return NextResponse.json({ order: updated, message: "Order cancelled and stock restored." });
  } catch (err) {
    console.error("Customer cancel order error:", err);
    return NextResponse.json({ error: "Failed to cancel order." }, { status: 500 });
  }
}
