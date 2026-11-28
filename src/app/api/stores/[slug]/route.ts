import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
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
      return NextResponse.json({ error: "Store not found." }, { status: 404 });
    }

    return NextResponse.json({ store });
  } catch {
    return NextResponse.json({ error: "Failed to load store." }, { status: 500 });
  }
}

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(3).max(800),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const user = await requireAuth();
    const { slug } = await context.params;
    const store = await prisma.store.findUnique({ where: { slug } });
    if (!store || store.status !== "APPROVED") {
      return NextResponse.json({ error: "Store not found." }, { status: 404 });
    }

    const body = await req.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid review." }, { status: 400 });
    }

    const review = await prisma.storeReview.upsert({
      where: { storeId_userId: { storeId: store.id, userId: user.id } },
      update: { rating: parsed.data.rating, comment: parsed.data.comment },
      create: {
        storeId: store.id,
        userId: user.id,
        rating: parsed.data.rating,
        comment: parsed.data.comment,
      },
      include: { user: { select: { name: true } } },
    });

    const agg = await prisma.storeReview.aggregate({
      where: { storeId: store.id },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await prisma.store.update({
      where: { id: store.id },
      data: {
        rating: Number((agg._avg.rating ?? 0).toFixed(1)),
        reviewCount: agg._count.rating,
      },
    });

    return NextResponse.json({ review });
  } catch {
    return NextResponse.json({ error: "Please sign in to review this store." }, { status: 401 });
  }
}
