import React from "react";
import { prisma } from "@/lib/prisma";
import { ProductListingView } from "@/components/ProductListingView";

export const dynamic = "force-dynamic";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const category = typeof sp.category === "string" ? sp.category : "";
  const brand = typeof sp.brand === "string" ? sp.brand : "";
  const section = typeof sp.section === "string" ? sp.section : "";
  const flashSale = sp.flashSale === "true";
  const sort = typeof sp.sort === "string" ? sp.sort : "popular";

  const [categories, brands] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true, parentId: null },
      select: { id: true, name: true, nameBn: true, slug: true, icon: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.brand.findMany({
      select: { id: true, name: true, slug: true },
      orderBy: { name: "asc" },
    }),
  ]);

  let title = "All Superstore Products";
  if (q) title = `Search results for "${q}"`;
  else if (flashSale) title = "⚡ Flash Sale Deals";
  else if (section === "best-sellers") title = "Best Sellers";
  else if (section === "trending") title = "Trending Products";
  else if (section === "daily-essentials") title = "Daily Grocery Essentials";

  return (
    <ProductListingView
      title={title}
      subtitle="Fresh groceries, daily essentials & lifestyle items delivered to your doorstep"
      initialQuery={q}
      initialCategorySlug={category}
      initialBrandSlug={brand}
      initialSection={section}
      initialFlashSale={flashSale}
      initialSort={sort}
      categories={categories}
      brands={brands}
    />
  );
}
