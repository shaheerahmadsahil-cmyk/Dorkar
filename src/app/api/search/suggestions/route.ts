import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const POPULAR_SEARCHES = [
  "Miniket Rice",
  "Soybean Oil",
  "Hilsa Fish",
  "Liquid Milk",
  "Eggs",
  "Baby Diaper",
  "Tea",
  "Turmeric Powder",
];

export async function GET(req: NextRequest) {
  try {
    const q = req.nextUrl.searchParams.get("q")?.trim() || "";
    if (!q) {
      return NextResponse.json({
        products: [],
        categories: [],
        brands: [],
        popularSearches: POPULAR_SEARCHES,
      });
    }

    const [products, categories, brands] = await Promise.all([
      prisma.product.findMany({
        where: {
          isActive: true,
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { nameBn: { contains: q, mode: "insensitive" } },
            { sku: { contains: q, mode: "insensitive" } },
          ],
        },
        select: {
          id: true,
          name: true,
          nameBn: true,
          slug: true,
          regularPrice: true,
          discountPrice: true,
          images: true,
          unit: true,
          category: { select: { name: true } },
        },
        take: 6,
        orderBy: { soldCount: "desc" },
      }),
      prisma.category.findMany({
        where: {
          isActive: true,
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { nameBn: { contains: q, mode: "insensitive" } },
          ],
        },
        select: { id: true, name: true, nameBn: true, slug: true, icon: true },
        take: 4,
      }),
      prisma.brand.findMany({
        where: { name: { contains: q, mode: "insensitive" } },
        select: { id: true, name: true, slug: true },
        take: 4,
      }),
    ]);

    return NextResponse.json({
      products,
      categories,
      brands,
      popularSearches: POPULAR_SEARCHES,
    });
  } catch {
    return NextResponse.json({ error: "Search failed." }, { status: 500 });
  }
}
