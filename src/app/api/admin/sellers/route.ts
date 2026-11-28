import { NextRequest, NextResponse } from "next/server";
import { CommissionType, StoreStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { dispatchNotification } from "@/lib/notifications";
import { logAudit } from "@/lib/audit";

export async function GET() {
  try {
    await requirePermission("sellers");
    const stores = await prisma.store.findMany({
      include: {
        owner: { select: { name: true, email: true, phone: true } },
        _count: { select: { products: true, orders: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ stores });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requirePermission("sellers");
    const { storeId, status, isVerified, isFeatured, commissionType, commissionValue } = await req.json();

    if (!storeId) {
      return NextResponse.json({ error: "Store ID is required." }, { status: 400 });
    }

    const existing = await prisma.store.findUnique({ where: { id: storeId } });
    if (!existing) {
      return NextResponse.json({ error: "Store not found." }, { status: 404 });
    }

    // If Admin verifies a pending store without explicitly passing status, approve it too
    const nextStatus = status
      ? (status as StoreStatus)
      : isVerified === true && existing.status === StoreStatus.PENDING
      ? StoreStatus.APPROVED
      : undefined;

    const store = await prisma.store.update({
      where: { id: storeId },
      data: {
        ...(nextStatus ? { status: nextStatus } : {}),
        ...(isVerified !== undefined ? { isVerified: Boolean(isVerified) } : {}),
        ...(isFeatured !== undefined ? { isFeatured: Boolean(isFeatured) } : {}),
        ...(commissionType ? { commissionType: commissionType as CommissionType } : {}),
        ...(commissionValue !== undefined ? { commissionValue: Number(commissionValue) } : {}),
      },
      include: { owner: true },
    });

    await logAudit({
      userId: admin.id,
      action: "STORE_UPDATED",
      entity: "Store",
      entityId: store.id,
      details: { status, isVerified, commissionType, commissionValue },
    });

    if (status) {
      await dispatchNotification({
        userId: store.ownerId,
        email: store.email || store.owner.email,
        phone: store.phone,
        title: `Store Status: ${status}`,
        message:
          status === "APPROVED"
            ? `Congratulations! Your store "${store.name}" is now approved and live on DORKAR.`
            : `Your store "${store.name}" status was updated to ${status}.`,
        type: "STORE",
        link: "/seller",
      });
    }

    return NextResponse.json({ store });
  } catch {
    return NextResponse.json({ error: "Failed to update store." }, { status: 500 });
  }
}
