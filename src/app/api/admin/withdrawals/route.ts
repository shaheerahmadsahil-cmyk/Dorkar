import { NextRequest, NextResponse } from "next/server";
import { WithdrawalStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { dispatchNotification } from "@/lib/notifications";
import { logAudit } from "@/lib/audit";

export async function GET() {
  try {
    await requirePermission("withdrawals");
    const withdrawals = await prisma.withdrawalRequest.findMany({
      include: {
        store: { select: { name: true, slug: true, ownerId: true, email: true, phone: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ withdrawals });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requirePermission("withdrawals");
    const { id, status, referenceId, adminNote } = await req.json();

    if (status === "PAID" && !referenceId) {
      return NextResponse.json(
        { error: "A verified settlement reference ID is required to mark a withdrawal as PAID." },
        { status: 400 }
      );
    }

    const updated = await prisma.withdrawalRequest.update({
      where: { id },
      data: {
        status: status as WithdrawalStatus,
        referenceId: referenceId || null,
        adminNote: adminNote || null,
      },
      include: { store: true },
    });

    await logAudit({
      userId: admin.id,
      action: "WITHDRAWAL_UPDATED",
      entity: "WithdrawalRequest",
      entityId: updated.id,
      details: { status, referenceId, amount: updated.amount },
    });

    await dispatchNotification({
      userId: updated.store.ownerId,
      email: updated.store.email,
      title: `Withdrawal ${status} (৳${updated.amount})`,
      message: referenceId
        ? `Your withdrawal of ৳${updated.amount} was settled (Ref: ${referenceId}).`
        : `Your withdrawal request of ৳${updated.amount} is now ${status}.`,
      type: "PAYMENT",
      link: "/seller?tab=earnings",
    });

    return NextResponse.json({ withdrawal: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update withdrawal." }, { status: 500 });
  }
}
