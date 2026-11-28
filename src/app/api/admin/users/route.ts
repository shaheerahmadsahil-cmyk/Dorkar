import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function GET(req: NextRequest) {
  try {
    await requirePermission("users");
    const role = req.nextUrl.searchParams.get("role") || "";
    const q = req.nextUrl.searchParams.get("q")?.trim() || "";

    const users = await prisma.user.findMany({
      where: {
        ...(role ? { role: role as Role } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { email: { contains: q, mode: "insensitive" } },
                { phone: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isVerified: true,
        isActive: true,
        isSuspended: true,
        lastActiveAt: true,
        createdAt: true,
        store: { select: { name: true, slug: true, status: true } },
        _count: { select: { orders: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ users });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requirePermission("users");
    const { userId, role, isActive, isSuspended } = await req.json();

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(role ? { role: role as Role } : {}),
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
        ...(isSuspended !== undefined ? { isSuspended: Boolean(isSuspended) } : {}),
      },
      select: { id: true, email: true, role: true, isActive: true, isSuspended: true },
    });

    await logAudit({
      userId: admin.id,
      action: "USER_UPDATED",
      entity: "User",
      entityId: updated.id,
      details: { role, isActive, isSuspended },
    });

    return NextResponse.json({ user: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update user." }, { status: 500 });
  }
}
