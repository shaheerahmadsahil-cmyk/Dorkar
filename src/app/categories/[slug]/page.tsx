import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ProductListingView } from "@/components/ProductListingView";

export const dynamic = "force-dynamic";

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [category, allCategories, brands] = await Promise.all([
    prisma.category.findUnique({
      where: { slug },
      include: {
        children: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
        parent: true,
      },
    }),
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

  if (!category) notFound();

  return (
    <ProductListingView
      title={`${category.icon || ""} ${category.name}`}
      subtitle={`${category.nameBn}${category.parent ? ` • ${category.parent.name}` : ""}`}
      initialCategorySlug={category.slug}
      categories={allCategories}
      brands={brands}
      subcategories={category.children}
    />
  );
}
