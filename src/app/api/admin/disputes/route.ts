import { NextRequest, NextResponse } from "next/server";
import { DisputeStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function GET() {
  try {
    await requirePermission("disputes");
    const [disputes, auditLogs] = await Promise.all([
      prisma.dispute.findMany({
        include: {
          order: { select: { orderNumber: true } },
          user: { select: { name: true, email: true } },
          store: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.auditLog.findMany({
        include: { user: { select: { email: true, role: true } } },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
    ]);
    return NextResponse.json({ disputes, auditLogs });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requirePermission("disputes");
    const { id, status, resolution } = await req.json();
    const dispute = await prisma.dispute.update({
      where: { id },
      data: {
        status: status as DisputeStatus,
        resolution: resolution || null,
      },
    });
    await logAudit({
      userId: admin.id,
      action: "DISPUTE_UPDATED",
      entity: "Dispute",
      entityId: dispute.id,
      details: { status, resolution },
    });
    return NextResponse.json({ dispute });
  } catch {
    return NextResponse.json({ error: "Failed to update dispute." }, { status: 500 });
  }
}
