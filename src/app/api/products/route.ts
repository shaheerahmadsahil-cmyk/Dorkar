import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const q = sp.get("q")?.trim() || "";
    const categorySlug = sp.get("category")?.trim() || "";
    const brandSlug = sp.get("brand")?.trim() || "";
    const minPrice = sp.get("minPrice") ? Number(sp.get("minPrice")) : undefined;
    const maxPrice = sp.get("maxPrice") ? Number(sp.get("maxPrice")) : undefined;
    const inStock = sp.get("inStock") === "true";
    const minDiscount = sp.get("minDiscount") ? Number(sp.get("minDiscount")) : undefined;
    const minRating = sp.get("minRating") ? Number(sp.get("minRating")) : undefined;
    const flashSale = sp.get("flashSale") === "true";
    const section = sp.get("section") || "";
    const sort = sp.get("sort") || "popular";
    const page = Math.max(1, Number(sp.get("page") || 1));
    const limit = Math.min(48, Math.max(1, Number(sp.get("limit") || 20)));

    const now = new Date();
    const where: Prisma.ProductWhereInput = {
      isActive: true,
      approvalStatus: "APPROVED",
      OR: [{ storeId: null }, { store: { status: "APPROVED" } }],
    };

    if (q) {
      where.AND = [
        ...(Array.isArray(where.AND) ? where.AND : []),
        {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { nameBn: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
            { sku: { contains: q, mode: "insensitive" } },
            { brand: { name: { contains: q, mode: "insensitive" } } },
            { category: { name: { contains: q, mode: "insensitive" } } },
          ],
        },
      ];
    }

    if (categorySlug) {
      const cat = await prisma.category.findUnique({
        where: { slug: categorySlug },
        include: { children: { select: { id: true } } },
      });
      if (cat) {
        const ids = [cat.id, ...cat.children.map((c) => c.id)];
        where.categoryId = { in: ids };
      } else {
        where.categoryId = "__none__";
      }
    }

    if (brandSlug) {
      where.brand = { slug: brandSlug };
    }

    if (inStock) {
      where.stock = { gt: 0 };
    }

    if (minDiscount !== undefined && !Number.isNaN(minDiscount) && minDiscount > 0) {
      where.discountPercent = { gte: minDiscount };
    }

    if (minRating !== undefined && !Number.isNaN(minRating) && minRating > 0) {
      where.rating = { gte: minRating };
    }

    if (flashSale || section === "flash-sale") {
      const activeFlashSale = await prisma.flashSale.findFirst({
        where: { isActive: true, startsAt: { lte: now }, endsAt: { gt: now } },
      });
      if (!activeFlashSale) {
        return NextResponse.json({ items: [], total: 0, page, totalPages: 0 });
      }
      where.isFlashSale = true;
    } else if (section === "best-sellers") {
      where.isBestSeller = true;
    } else if (section === "trending") {
      where.isTrending = true;
    } else if (section === "new-arrivals") {
      where.isNewArrival = true;
    } else if (section === "daily-essentials") {
      where.isDailyEssential = true;
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      const priceCond: Prisma.FloatFilter = {};
      if (minPrice !== undefined && !Number.isNaN(minPrice)) priceCond.gte = minPrice;
      if (maxPrice !== undefined && !Number.isNaN(maxPrice)) priceCond.lte = maxPrice;
      where.AND = [
        ...(Array.isArray(where.AND) ? where.AND : []),
        {
          OR: [
            { discountPrice: priceCond },
            { AND: [{ discountPrice: null }, { regularPrice: priceCond }] },
          ],
        },
      ];
    }

    let orderBy: Prisma.ProductOrderByWithRelationInput = { soldCount: "desc" };
    if (sort === "newest") orderBy = { createdAt: "desc" };
    else if (sort === "price-asc") orderBy = { regularPrice: "asc" };
    else if (sort === "price-desc") orderBy = { regularPrice: "desc" };
    else if (sort === "rating") orderBy = { rating: "desc" };

    const [items, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          category: { select: { id: true, name: true, nameBn: true, slug: true } },
          brand: { select: { id: true, name: true, slug: true } },
          store: { select: { id: true, name: true, slug: true, isVerified: true } },
        },
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.product.count({ where }),
    ]);

    return NextResponse.json({
      items,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    console.error("Products GET error:", err);
    return NextResponse.json({ error: "Failed to load products." }, { status: 500 });
  }
}
