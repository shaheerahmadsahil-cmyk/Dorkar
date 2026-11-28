import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";

export async function GET() {
  try {
    await requirePermission("delivery");
    const slots = await prisma.deliveryTimeSlot.findMany({ orderBy: { startTime: "asc" } });
    return NextResponse.json({ slots });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await requirePermission("delivery");
    const body = await req.json();
    const slot = await prisma.deliveryTimeSlot.create({
      data: {
        name: body.name,
        startTime: body.startTime,
        endTime: body.endTime,
        area: body.area || "All",
        maxOrders: Number(body.maxOrders || 50),
        isSameDay: body.isSameDay !== false,
        isActive: body.isActive !== false,
      },
    });
    return NextResponse.json({ slot });
  } catch {
    return NextResponse.json({ error: "Failed to create delivery slot." }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requirePermission("delivery");
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });
    await prisma.deliveryTimeSlot.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete slot." }, { status: 400 });
  }
}
