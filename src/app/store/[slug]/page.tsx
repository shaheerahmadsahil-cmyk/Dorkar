import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { StorefrontClient } from "@/components/StorefrontClient";

export const dynamic = "force-dynamic";

export default async function StorefrontPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const store = await prisma.store.findUnique({
    where: { slug },
    include: {
      owner: { select: { id: true, name: true, lastActiveAt: true } },
      storeReviews: {
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      },
      products: {
        where: { isActive: true, approvalStatus: "APPROVED" },
        include: {
          category: { select: { id: true, name: true, slug: true } },
          brand: { select: { id: true, name: true, slug: true } },
        },
        orderBy: { soldCount: "desc" },
      },
    },
  });

  if (!store || store.status !== "APPROVED") {
    notFound();
  }

  const serialized = {
    ...store,
    socialLinks: (store.socialLinks as Record<string, string>) || {},
    owner: { ...store.owner, lastActiveAt: store.owner.lastActiveAt.toISOString() },
    storeReviews: store.storeReviews.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
  };

  return <StorefrontClient store={serialized} />;
}
