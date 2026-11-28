import { NextRequest, NextResponse } from "next/server";
import { StoreStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const q = req.nextUrl.searchParams.get("q")?.trim() || "";
    const category = req.nextUrl.searchParams.get("category")?.trim() || "";
    const district = req.nextUrl.searchParams.get("district")?.trim() || "";

    const stores = await prisma.store.findMany({
      where: {
        status: StoreStatus.APPROVED,
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { description: { contains: q, mode: "insensitive" } },
                { businessCategory: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
        ...(category ? { businessCategory: { contains: category, mode: "insensitive" } } : {}),
        ...(district ? { district: { equals: district, mode: "insensitive" } } : {}),
      },
      include: {
        _count: { select: { products: { where: { isActive: true, approvalStatus: "APPROVED" } } } },
      },
      orderBy: [{ isFeatured: "desc" }, { isVerified: "desc" }, { rating: "desc" }],
    });

    return NextResponse.json({ stores });
  } catch {
    return NextResponse.json({ error: "Failed to load stores." }, { status: 500 });
  }
}
