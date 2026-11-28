import { NextRequest, NextResponse } from "next/server";
import { DiscountType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireSeller } from "@/lib/auth";

export async function GET() {
  try {
    const { store } = await requireSeller();
    const coupons = await prisma.coupon.findMany({
      where: { storeId: store.id },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ coupons });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { store } = await requireSeller();
    const body = await req.json();
    const coupon = await prisma.coupon.create({
      data: {
        code: String(body.code).trim().toUpperCase(),
        name: body.name || null,
        description: body.description || `${store.name} Store Coupon`,
        storeId: store.id,
        discountType: (body.discountType as DiscountType) || DiscountType.PERCENTAGE,
        discountValue: Number(body.discountValue),
        minOrderAmount: Number(body.minOrderAmount || 0),
        maxDiscount: body.maxDiscount ? Number(body.maxDiscount) : null,
        usageLimit: body.usageLimit ? Number(body.usageLimit) : null,
        isActive: true,
      },
    });
    return NextResponse.json({ coupon });
  } catch {
    return NextResponse.json({ error: "Failed to create store coupon (code may already exist)." }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { store } = await requireSeller();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });
    await prisma.coupon.deleteMany({ where: { id, storeId: store.id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete coupon." }, { status: 400 });
  }
}
