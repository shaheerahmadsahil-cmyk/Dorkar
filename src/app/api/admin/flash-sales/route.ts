import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  try {
    await requireAdmin();
    const flashSales = await prisma.flashSale.findMany({ orderBy: { createdAt: "desc" } });
    return NextResponse.json({ flashSales });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const body = await req.json();
    const flashSale = await prisma.flashSale.create({
      data: {
        title: body.title || "Flash Sale",
        subtitle: body.subtitle || null,
        startsAt: new Date(body.startsAt || Date.now()),
        endsAt: new Date(body.endsAt || Date.now() + 24 * 60 * 60 * 1000),
        isActive: body.isActive !== false,
      },
    });
    return NextResponse.json({ flashSale });
  } catch {
    return NextResponse.json({ error: "Failed to create flash sale." }, { status: 400 });
  }
}
