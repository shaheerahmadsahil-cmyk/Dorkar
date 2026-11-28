import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const { code, subtotal } = await req.json();
    const cleanCode = String(code || "").trim().toUpperCase();
    if (!cleanCode) {
      return NextResponse.json({ error: "Please enter a coupon code." }, { status: 400 });
    }

    const coupon = await prisma.coupon.findUnique({ where: { code: cleanCode } });
    if (!coupon || !coupon.isActive) {
      return NextResponse.json({ error: "Invalid or inactive coupon code." }, { status: 404 });
    }
    if (coupon.expiresAt && coupon.expiresAt < new Date()) {
      return NextResponse.json({ error: "This coupon has expired." }, { status: 400 });
    }
    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
      return NextResponse.json({ error: "This coupon has reached its usage limit." }, { status: 400 });
    }
    if (Number(subtotal) < coupon.minOrderAmount) {
      return NextResponse.json(
        { error: `Minimum order of ৳${coupon.minOrderAmount} required for ${coupon.code}.` },
        { status: 400 }
      );
    }

    let discountAmount = 0;
    if (coupon.discountType === "PERCENTAGE") {
      discountAmount = (Number(subtotal) * coupon.discountValue) / 100;
      if (coupon.maxDiscount && discountAmount > coupon.maxDiscount) {
        discountAmount = coupon.maxDiscount;
      }
    } else {
      discountAmount = coupon.discountValue;
    }

    discountAmount = Math.min(Number(subtotal), Math.round(discountAmount));

    return NextResponse.json({
      code: coupon.code,
      description: coupon.description,
      discountAmount,
    });
  } catch {
    return NextResponse.json({ error: "Failed to validate coupon." }, { status: 500 });
  }
}
