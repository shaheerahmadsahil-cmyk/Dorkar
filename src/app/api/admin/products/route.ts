import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { slugify, validateProductPricing } from "@/lib/format";
import { deleteOrArchiveProduct } from "@/lib/product-delete";

export async function GET() {
  try {
    await requirePermission("products");
    const products = await prisma.product.findMany({
      include: {
        category: { select: { id: true, name: true } },
        brand: { select: { id: true, name: true } },
        store: { select: { id: true, name: true, slug: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ products });
  } catch (err) {
    const code = err instanceof Error && err.message === "FORBIDDEN" ? 403 : 401;
    return NextResponse.json({ error: code === 403 ? "Forbidden" : "Unauthorized" }, { status: code });
  }
}

export async function POST(req: NextRequest) {
  try {
    await requirePermission("products");
    const body = await req.json();
    const pricing = validateProductPricing({
      regularPrice: body.regularPrice,
      discountPrice: body.discountPrice,
      allowExtremeDiscount: Boolean(body.confirmExtremeDiscount),
    });
    if (!pricing.ok) {
      return NextResponse.json({ error: pricing.error }, { status: 400 });
    }
    const { regularPrice, discountPrice, discountPercent } = pricing;
    const baseSlug = slugify(body.slug || body.name);
    const slug = `${baseSlug}-${Math.floor(100 + Math.random() * 900)}`;

    const product = await prisma.product.create({
      data: {
        name: body.name,
        nameBn: body.nameBn || null,
        slug,
        sku: body.sku || `DRK-${Date.now()}`,
        description: body.description || body.name,
        shortDescription: body.shortDescription || null,
        specifications: body.specifications || {},
        regularPrice,
        discountPrice,
        discountPercent,
        stock: Number(body.stock ?? 0),
        lowStockThreshold: Number(body.lowStockThreshold ?? 10),
        unit: body.unit || "1 pc",
        images: Array.isArray(body.images) && body.images.length > 0 ? body.images : ["/images/products/aci-pure-miniket-rice-5kg.svg"],
        badges: Array.isArray(body.badges) ? body.badges : [],
        isFeatured: Boolean(body.isFeatured),
        isTrending: Boolean(body.isTrending),
        isNewArrival: Boolean(body.isNewArrival),
        isBestSeller: Boolean(body.isBestSeller),
        isDailyEssential: Boolean(body.isDailyEssential),
        isFlashSale: Boolean(body.isFlashSale),
        isActive: body.isActive !== false,
        categoryId: body.categoryId,
        brandId: body.brandId || null,
      },
    });
    return NextResponse.json({ product });
  } catch (err) {
    console.error("Admin product create error:", err);
    return NextResponse.json({ error: "Failed to create product." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requirePermission("products");
    const body = await req.json();
    if (!body.id) return NextResponse.json({ error: "Product ID required." }, { status: 400 });

    const regularPrice = body.regularPrice !== undefined ? Number(body.regularPrice) : undefined;
    const discountPrice = body.discountPrice !== undefined ? (body.discountPrice ? Number(body.discountPrice) : null) : undefined;

    const existing = await prisma.product.findUnique({ where: { id: body.id } });
    if (!existing) return NextResponse.json({ error: "Product not found." }, { status: 404 });

    const finalReg = regularPrice ?? existing.regularPrice;
    const finalDisc = discountPrice !== undefined ? discountPrice : existing.discountPrice;

    let finalDiscountPercent = existing.discountPercent;
    if (regularPrice !== undefined || discountPrice !== undefined) {
      const pricing = validateProductPricing({
        regularPrice: finalReg,
        discountPrice: finalDisc,
        allowExtremeDiscount: Boolean(body.confirmExtremeDiscount),
      });
      if (!pricing.ok) {
        return NextResponse.json({ error: pricing.error }, { status: 400 });
      }
      finalDiscountPercent = pricing.discountPercent;
    }

    const product = await prisma.product.update({
      where: { id: body.id },
      data: {
        name: body.name ?? existing.name,
        nameBn: body.nameBn !== undefined ? body.nameBn : existing.nameBn,
        sku: body.sku ?? existing.sku,
        description: body.description ?? existing.description,
        regularPrice: finalReg,
        discountPrice: finalDisc,
        discountPercent: finalDiscountPercent,
        stock: body.stock !== undefined ? Number(body.stock) : existing.stock,
        unit: body.unit ?? existing.unit,
        images: Array.isArray(body.images) ? body.images : existing.images,
        badges: Array.isArray(body.badges) ? body.badges : existing.badges,
        isFeatured: body.isFeatured !== undefined ? Boolean(body.isFeatured) : existing.isFeatured,
        isTrending: body.isTrending !== undefined ? Boolean(body.isTrending) : existing.isTrending,
        isNewArrival: body.isNewArrival !== undefined ? Boolean(body.isNewArrival) : existing.isNewArrival,
        isBestSeller: body.isBestSeller !== undefined ? Boolean(body.isBestSeller) : existing.isBestSeller,
        isDailyEssential: body.isDailyEssential !== undefined ? Boolean(body.isDailyEssential) : existing.isDailyEssential,
        isFlashSale: body.isFlashSale !== undefined ? Boolean(body.isFlashSale) : existing.isFlashSale,
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : existing.isActive,
        categoryId: body.categoryId ?? existing.categoryId,
        brandId: body.brandId !== undefined ? body.brandId || null : existing.brandId,
      },
    });
    return NextResponse.json({ product });
  } catch {
    return NextResponse.json({ error: "Failed to update product." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requirePermission("products");
  } catch (err) {
    const code = err instanceof Error && err.message === "FORBIDDEN" ? 403 : 401;
    return NextResponse.json({ error: code === 403 ? "Permission denied." : "Authentication required." }, { status: code });
  }

  try {
    const id = req.nextUrl.searchParams.get("id");
    const idsParam = req.nextUrl.searchParams.get("ids");
    const allowArchive = req.nextUrl.searchParams.get("mode") !== "permanent";
    const body = await req.json().catch(() => ({}));
    const bodyIds: string[] = Array.isArray(body?.ids) ? body.ids.map(String) : [];
    const targetIds = Array.from(
      new Set([
        ...(id ? [id] : []),
        ...(idsParam ? idsParam.split(",").map((s) => s.trim()).filter(Boolean) : []),
        ...bodyIds,
      ])
    );

    if (targetIds.length === 0) {
      return NextResponse.json({ error: "Product ID is required." }, { status: 400 });
    }

    if (targetIds.length === 1) {
      const result = await deleteOrArchiveProduct({ productId: targetIds[0], allowArchive });
      if (result.status !== 200) {
        return NextResponse.json({ error: result.error }, { status: result.status });
      }
      return NextResponse.json({ ok: true, action: result.action, message: result.message });
    }

    const results = [];
    for (const pid of targetIds) {
      const r = await deleteOrArchiveProduct({ productId: pid, allowArchive: true });
      results.push({ id: pid, ...r });
    }
    const deletedCount = results.filter((r) => r.action === "DELETED").length;
    const archivedCount = results.filter((r) => r.action === "ARCHIVED").length;
    return NextResponse.json({
      ok: true,
      deletedCount,
      archivedCount,
      message: `Processed ${targetIds.length} product(s): ${deletedCount} permanently deleted, ${archivedCount} archived.`,
    });
  } catch (err) {
    console.error("Admin product delete error:", err);
    return NextResponse.json({ error: "Failed to delete product due to a server error." }, { status: 500 });
  }
}
