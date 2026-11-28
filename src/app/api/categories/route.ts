import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const [categories, productCounts] = await Promise.all([
      prisma.category.findMany({
        where: { isActive: true, parentId: null },
        include: {
          children: {
            where: { isActive: true },
            orderBy: { sortOrder: "asc" },
          },
        },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.product.groupBy({
        by: ["categoryId"],
        where: {
          isActive: true,
          approvalStatus: "APPROVED",
          OR: [{ storeId: null }, { store: { status: "APPROVED" } }],
        },
        _count: { _all: true },
      }),
    ]);

    const countMap = new Map<string, number>();
    for (const row of productCounts) {
      countMap.set(row.categoryId, row._count._all);
    }

    const enriched = categories.map((cat) => {
      const childrenWithCount = cat.children.map((child) => ({
        ...child,
        productCount: countMap.get(child.id) || 0,
      }));
      const totalCount =
        (countMap.get(cat.id) || 0) +
        childrenWithCount.reduce((sum, child) => sum + child.productCount, 0);

      return {
        ...cat,
        children: childrenWithCount,
        productCount: totalCount,
        _count: { products: totalCount },
      };
    });

    return NextResponse.json({ categories: enriched });
  } catch {
    return NextResponse.json({ error: "Failed to load categories." }, { status: 500 });
  }
}
