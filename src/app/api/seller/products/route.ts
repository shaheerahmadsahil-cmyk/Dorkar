import { NextRequest, NextResponse } from "next/server";
import { ProductApprovalStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireSeller } from "@/lib/auth";
import { slugify, validateProductPricing } from "@/lib/format";

export async function GET() {
  try {
    const { store } = await requireSeller();
    const products = await prisma.product.findMany({
      where: { storeId: store.id },
      include: {
        category: { select: { id: true, name: true } },
        variants: true,
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ products });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { store } = await requireSeller();
    if (store.status !== "APPROVED") {
      return NextResponse.json(
        { error: "Your store must be approved by an admin before publishing products." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const pricing = validateProductPricing({
      regularPrice: body.regularPrice,
      discountPrice: body.discountPrice,
      allowExtremeDiscount: false,
    });
    if (!pricing.ok) {
      return NextResponse.json({ error: pricing.error }, { status: 400 });
    }
    const { regularPrice, discountPrice, discountPercent } = pricing;
    const slug = `${slugify(body.name)}-${Math.floor(100 + Math.random() * 900)}`;

    const product = await prisma.product.create({
      data: {
        name: body.name,
        nameBn: body.nameBn || null,
        slug,
        sku: body.sku || `SLR-${Date.now()}`,
        barcode: body.barcode || null,
        description: body.description || body.name,
        regularPrice,
        discountPrice,
        discountPercent,
        stock: Number(body.stock ?? 0),
        unit: body.unit || "1 pc",
        images:
          Array.isArray(body.images) && body.images.length > 0
            ? body.images
            : ["/images/products/aci-pure-miniket-rice-5kg.svg"],
        categoryId: body.categoryId,
        storeId: store.id,
        isNewArrival: true,
        isActive: true,
        approvalStatus: ProductApprovalStatus.APPROVED,
        ...(Array.isArray(body.variants) && body.variants.length > 0
          ? {
              variants: {
                create: body.variants.map((v: { name: string; price: number; stock: number }, idx: number) => ({
                  name: v.name,
                  sku: `${body.sku || slug}-V${idx + 1}`,
                  price: Number(v.price || regularPrice),
                  stock: Number(v.stock || 0),
                })),
              },
            }
          : {}),
      },
    });

    return NextResponse.json({ product });
  } catch (err) {
    console.error("Seller product create error:", err);
    return NextResponse.json({ error: "Failed to create product." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { store } = await requireSeller();
    const body = await req.json();
    const existing = await prisma.product.findFirst({
      where: { id: body.id, storeId: store.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Product not found in your store." }, { status: 404 });
    }

    const reg = body.regularPrice !== undefined ? Number(body.regularPrice) : existing.regularPrice;
    const disc =
      body.discountPrice !== undefined
        ? body.discountPrice
          ? Number(body.discountPrice)
          : null
        : existing.discountPrice;

    let discountPercent = existing.discountPercent;
    if (body.regularPrice !== undefined || body.discountPrice !== undefined) {
      const pricing = validateProductPricing({
        regularPrice: reg,
        discountPrice: disc,
        allowExtremeDiscount: false,
      });
      if (!pricing.ok) {
        return NextResponse.json({ error: pricing.error }, { status: 400 });
      }
      discountPercent = pricing.discountPercent;
    }

    const product = await prisma.product.update({
      where: { id: existing.id },
      data: {
        name: body.name ?? existing.name,
        regularPrice: reg,
        discountPrice: disc,
        discountPercent,
        stock: body.stock !== undefined ? Number(body.stock) : existing.stock,
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : existing.isActive,
      },
    });
    return NextResponse.json({ product });
  } catch {
    return NextResponse.json({ error: "Failed to update product." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { store } = await requireSeller();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

    const existing = await prisma.product.findFirst({ where: { id, storeId: store.id } });
    if (!existing) return NextResponse.json({ error: "Product not found." }, { status: 404 });

    await prisma.product.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Cannot delete product referenced by orders." }, { status: 400 });
  }
}
