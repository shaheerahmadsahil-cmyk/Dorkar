import { NextRequest, NextResponse } from "next/server";
import { CommissionType, StoreStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { dispatchNotification } from "@/lib/notifications";
import { logAudit } from "@/lib/audit";

export async function GET(req: NextRequest) {
  try {
    await requirePermission("sellers");
    const statusParam = req.nextUrl.searchParams.get("status");
    const where =
      statusParam && Object.values(StoreStatus).includes(statusParam as StoreStatus)
        ? { status: statusParam as StoreStatus }
        : undefined;

    const stores = await prisma.store.findMany({
      where,
      include: {
        owner: { select: { name: true, email: true, phone: true } },
        _count: { select: { products: true, orders: true } },
        approvalHistory: { orderBy: { createdAt: "desc" }, take: 20 },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ stores }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requirePermission("sellers");
    const { storeId, status, reason, isVerified, isFeatured, commissionType, commissionValue } = await req.json();

    if (!storeId) {
      return NextResponse.json({ error: "Store ID is required." }, { status: 400 });
    }

    if (status && !Object.values(StoreStatus).includes(status as StoreStatus)) {
      return NextResponse.json({ error: "Invalid store status." }, { status: 400 });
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

    const trimmedReason = typeof reason === "string" ? reason.trim() : "";
    if ((nextStatus === StoreStatus.REJECTED || nextStatus === StoreStatus.SUSPENDED) && !trimmedReason) {
      return NextResponse.json(
        { error: "A reason is required when rejecting or suspending a seller." },
        { status: 400 }
      );
    }

    const store = await prisma.store.update({
      where: { id: storeId },
      data: {
        ...(nextStatus
          ? {
              status: nextStatus,
              rejectionReason:
                nextStatus === StoreStatus.APPROVED || nextStatus === StoreStatus.PENDING
                  ? null
                  : trimmedReason,
              reviewedBy: admin.id,
              reviewedAt: new Date(),
            }
          : {}),
        ...(isVerified !== undefined ? { isVerified: Boolean(isVerified) } : {}),
        ...(isFeatured !== undefined ? { isFeatured: Boolean(isFeatured) } : {}),
        ...(commissionType ? { commissionType: commissionType as CommissionType } : {}),
        ...(commissionValue !== undefined ? { commissionValue: Number(commissionValue) } : {}),
      },
      include: {
        owner: { select: { name: true, email: true, phone: true } },
        _count: { select: { products: true, orders: true } },
        approvalHistory: { orderBy: { createdAt: "desc" }, take: 20 },
      },
    });

    if (nextStatus) {
      await prisma.storeApprovalHistory.create({
        data: {
          storeId: store.id,
          status: nextStatus,
          reason: trimmedReason || (nextStatus === StoreStatus.APPROVED ? "Approved by admin" : null),
          adminId: admin.id,
          adminEmail: admin.email,
        },
      });
    }

    await logAudit({
      userId: admin.id,
      action: nextStatus ? `STORE_STATUS_${nextStatus}` : "STORE_UPDATED",
      entity: "Store",
      entityId: store.id,
      details: { status: nextStatus, reason: trimmedReason || undefined, isVerified, commissionType, commissionValue },
    });

    if (nextStatus) {
      const notificationMessage =
        nextStatus === StoreStatus.APPROVED
          ? `Congratulations! Your store "${store.name}" is now approved and live on DORKAR. You can now publish products.`
          : nextStatus === StoreStatus.REJECTED
          ? `Your store "${store.name}" application was rejected. Reason: ${trimmedReason}`
          : nextStatus === StoreStatus.SUSPENDED
          ? `Your store "${store.name}" has been suspended. Reason: ${trimmedReason}`
          : `Your store "${store.name}" status was updated to ${nextStatus}.`;

      await dispatchNotification({
        userId: store.ownerId,
        email: store.email || store.owner.email,
        phone: store.phone,
        title: `Store Status: ${nextStatus}`,
        message: notificationMessage,
        type: "STORE",
        link: "/seller",
      });
    }

    const updatedStore = await prisma.store.findUnique({
      where: { id: store.id },
      include: {
        owner: { select: { name: true, email: true, phone: true } },
        _count: { select: { products: true, orders: true } },
        approvalHistory: { orderBy: { createdAt: "desc" }, take: 20 },
      },
    });

    return NextResponse.json({ store: updatedStore || store });
  } catch {
    return NextResponse.json({ error: "Failed to update store." }, { status: 500 });
  }
}
