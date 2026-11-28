import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSeller } from "@/lib/auth";

export async function PATCH(req: NextRequest) {
  try {
    const { store } = await requireSeller();
    const body = await req.json();

    const updated = await prisma.store.update({
      where: { id: store.id },
      data: {
        name: body.name ?? store.name,
        description: body.description !== undefined ? body.description : store.description,
        logoUrl: body.logoUrl !== undefined ? body.logoUrl : store.logoUrl,
        bannerUrl: body.bannerUrl !== undefined ? body.bannerUrl : store.bannerUrl,
        address: body.address ?? store.address,
        district: body.district ?? store.district,
        area: body.area ?? store.area,
        phone: body.phone ?? store.phone,
        policies: body.policies !== undefined ? body.policies : store.policies,
        codEnabled: body.codEnabled !== undefined ? Boolean(body.codEnabled) : store.codEnabled,
        shippingFee: body.shippingFee !== undefined ? Number(body.shippingFee) : store.shippingFee,
        freeShippingMin: body.freeShippingMin !== undefined ? Number(body.freeShippingMin) : store.freeShippingMin,
      },
    });

    return NextResponse.json({ store: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update store settings." }, { status: 500 });
  }
}
