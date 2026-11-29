import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ProductDetailClient } from "@/components/ProductDetailClient";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const product = await prisma.product.findUnique({
    where: { slug },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      brand: { select: { id: true, name: true, slug: true } },
      store: {
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
          isVerified: true,
          owner: { select: { lastActiveAt: true } },
        },
      },
      reviews: {
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!product || !product.isActive || product.approvalStatus !== "APPROVED" || (product.store && product.store.status !== "APPROVED")) {
    notFound();
  }

  const [relatedProducts, frequentlyBoughtTogether] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true, categoryId: product.categoryId, id: { not: product.id } },
      include: {
        brand: { select: { name: true, slug: true } },
        category: { select: { name: true, slug: true } },
      },
      take: 4,
    }),
    prisma.product.findMany({
      where: { isActive: true, isDailyEssential: true, id: { not: product.id } },
      include: {
        brand: { select: { name: true, slug: true } },
        category: { select: { name: true, slug: true } },
      },
      take: 4,
      orderBy: { soldCount: "desc" },
    }),
  ]);

  const serializedProduct = {
    ...product,
    specifications: (product.specifications as Record<string, string>) || {},
    store: product.store
      ? {
          ...product.store,
          owner: { lastActiveAt: product.store.owner.lastActiveAt.toISOString() },
        }
      : null,
    reviews: product.reviews.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
  };

  return (
    <ProductDetailClient
      product={serializedProduct}
      relatedProducts={relatedProducts}
      frequentlyBoughtTogether={frequentlyBoughtTogether}
    />
  );
}
