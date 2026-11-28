import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

const reviewSchema = z.object({
  productId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  title: z.string().max(120).optional(),
  comment: z.string().min(5).max(1000),
});

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please sign in to leave a review." }, { status: 401 });
    }

    const body = await req.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid review." }, { status: 400 });
    }

    const product = await prisma.product.findUnique({
      where: { id: parsed.data.productId },
      include: { store: { select: { ownerId: true } } },
    });
    if (!product || !product.isActive) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }
    if (product.store?.ownerId === user.id) {
      return NextResponse.json({ error: "You cannot review your own store's product." }, { status: 403 });
    }

    const hasPurchased = await prisma.orderItem.findFirst({
      where: {
        productId: parsed.data.productId,
        order: { userId: user.id, status: "DELIVERED" },
      },
    });

    const review = await prisma.review.upsert({
      where: { productId_userId: { productId: parsed.data.productId, userId: user.id } },
      update: {
        rating: parsed.data.rating,
        title: parsed.data.title || null,
        comment: parsed.data.comment,
        isVerifiedPurchase: Boolean(hasPurchased),
      },
      create: {
        productId: parsed.data.productId,
        userId: user.id,
        rating: parsed.data.rating,
        title: parsed.data.title || null,
        comment: parsed.data.comment,
        isVerifiedPurchase: Boolean(hasPurchased),
      },
      include: { user: { select: { name: true } } },
    });

    const agg = await prisma.review.aggregate({
      where: { productId: parsed.data.productId },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await prisma.product.update({
      where: { id: parsed.data.productId },
      data: {
        rating: Number((agg._avg.rating ?? 0).toFixed(1)),
        reviewCount: agg._count.rating,
      },
    });

    return NextResponse.json({ review });
  } catch (err) {
    console.error("Review error:", err);
    return NextResponse.json({ error: "Failed to submit review." }, { status: 500 });
  }
}
