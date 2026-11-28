import { NextRequest, NextResponse } from "next/server";
import { BannerPlacement } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  try {
    await requireAdmin();
    const banners = await prisma.banner.findMany({ orderBy: [{ placement: "asc" }, { sortOrder: "asc" }] });
    return NextResponse.json({ banners });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const body = await req.json();
    const banner = await prisma.banner.create({
      data: {
        title: body.title,
        titleBn: body.titleBn || null,
        subtitle: body.subtitle || null,
        imageUrl: body.imageUrl || "/images/banners/hero-fresh-grocery.svg",
        ctaText: body.ctaText || "Shop Now",
        ctaLink: body.ctaLink || "/products",
        placement: (body.placement as BannerPlacement) || BannerPlacement.HERO,
        sortOrder: Number(body.sortOrder || 0),
        isActive: body.isActive !== false,
      },
    });
    return NextResponse.json({ banner });
  } catch {
    return NextResponse.json({ error: "Failed to create banner." }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requireAdmin();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });
    await prisma.banner.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete banner." }, { status: 400 });
  }
}
