import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  try {
    await requireAdmin();
    const areas = await prisma.deliveryArea.findMany({ orderBy: [{ district: "asc" }, { area: "asc" }] });
    return NextResponse.json({ areas });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const body = await req.json();
    const area = await prisma.deliveryArea.upsert({
      where: {
        district_city_area: {
          district: body.district,
          city: body.city,
          area: body.area,
        },
      },
      update: {
        deliveryCharge: Number(body.deliveryCharge),
        freeDeliveryMin: Number(body.freeDeliveryMin),
        minOrderAmount: Number(body.minOrderAmount),
        estimatedWindow: body.estimatedWindow || "Same Day / Next Day",
        isActive: body.isActive !== false,
      },
      create: {
        district: body.district,
        city: body.city,
        area: body.area,
        deliveryCharge: Number(body.deliveryCharge ?? 60),
        freeDeliveryMin: Number(body.freeDeliveryMin ?? 1500),
        minOrderAmount: Number(body.minOrderAmount ?? 200),
        estimatedWindow: body.estimatedWindow || "Same Day / Next Day",
        isActive: true,
      },
    });
    return NextResponse.json({ area });
  } catch {
    return NextResponse.json({ error: "Failed to save delivery area." }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requireAdmin();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });
    await prisma.deliveryArea.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete delivery area." }, { status: 400 });
  }
}
