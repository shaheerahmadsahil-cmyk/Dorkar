import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/format";

export async function GET() {
  try {
    await requireAdmin();
    const categories = await prisma.category.findMany({
      include: { parent: { select: { name: true } }, _count: { select: { products: true } } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
    return NextResponse.json({ categories });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const body = await req.json();
    const category = await prisma.category.create({
      data: {
        name: body.name,
        nameBn: body.nameBn || body.name,
        slug: slugify(body.slug || body.name),
        icon: body.icon || "📦",
        parentId: body.parentId || null,
        isFeatured: Boolean(body.isFeatured),
        isActive: body.isActive !== false,
      },
    });
    return NextResponse.json({ category });
  } catch {
    return NextResponse.json({ error: "Failed to create category." }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requireAdmin();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });
    await prisma.category.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Cannot delete category with products." }, { status: 400 });
  }
}
