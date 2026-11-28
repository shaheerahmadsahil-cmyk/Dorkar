import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { OrderStatus, PaymentMethod, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCartSessionId, getCurrentUser } from "@/lib/auth";
import { initiateOnlinePayment } from "@/lib/payments";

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
      include: { product: true },
    });

    if (cartItems.length === 0) {
      return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
    }

    let subtotal = 0;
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
      const unitPrice = item.product.discountPrice ?? item.product.regularPrice;
      subtotal += unitPrice * item.quantity;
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

    if (areaRule && subtotal < areaRule.minOrderAmount) {
      return NextResponse.json(
        { error: `Minimum order amount for ${areaRule.area} is ৳${areaRule.minOrderAmount}.` },
        { status: 400 }
      );
    }

    const baseDeliveryCharge = areaRule ? areaRule.deliveryCharge : 80;
    const freeDeliveryThreshold = areaRule ? areaRule.freeDeliveryMin : 1500;
    const deliveryCharge = subtotal >= freeDeliveryThreshold ? 0 : baseDeliveryCharge;

    let discountAmount = 0;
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
        subtotal >= coupon.minOrderAmount
      ) {
        if (coupon.discountType === "PERCENTAGE") {
          discountAmount = (subtotal * coupon.discountValue) / 100;
          if (coupon.maxDiscount && discountAmount > coupon.maxDiscount) {
            discountAmount = coupon.maxDiscount;
          }
        } else {
          discountAmount = coupon.discountValue;
        }
        discountAmount = Math.min(subtotal, Math.round(discountAmount));
        appliedCouponCode = coupon.code;
      }
    }

    const totalAmount = Math.max(0, Math.round(subtotal - discountAmount + deliveryCharge));
    const orderNumber = `DRK-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;

    let redirectUrl: string | null = null;
    let paymentReference: string | null = null;
    let gatewayName = "COD";

    if (data.paymentMethod !== PaymentMethod.COD) {
      const paymentInit = await initiateOnlinePayment({
        method: data.paymentMethod,
        orderNumber,
        amount: totalAmount,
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

    const order = await prisma.$transaction(async (tx) => {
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

      const created = await tx.order.create({
        data: {
          orderNumber,
          userId: user?.id ?? null,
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
          subtotal,
          discountAmount,
          deliveryCharge,
          totalAmount,
          couponCode: appliedCouponCode,
          status: OrderStatus.PENDING,
          items: {
            create: cartItems.map((item) => {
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
              tranId: orderNumber,
              amount: totalAmount,
              currency: "BDT",
              status:
                data.paymentMethod === PaymentMethod.COD
                  ? PaymentStatus.UNPAID
                  : PaymentStatus.PENDING_GATEWAY,
            },
          },
        },
        include: { items: true },
      });

      if (user) {
        await tx.notification.create({
          data: {
            userId: user.id,
            title: `Order Placed (${orderNumber})`,
            message: `Your order of ৳${totalAmount} has been received.`,
            type: "ORDER",
            link: `/track-order?orderNumber=${orderNumber}`,
          },
        });
      }

      await tx.cartItem.deleteMany({
        where: user ? { userId: user.id } : { sessionId: sessionId! },
      });

      return created;
    });

    return NextResponse.json({
      order,
      redirectUrl,
      message: "Order placed successfully!",
    });
  } catch (err) {
    console.error("Checkout error:", err);
    return NextResponse.json({ error: "Checkout failed. Please try again." }, { status: 500 });
  }
}
