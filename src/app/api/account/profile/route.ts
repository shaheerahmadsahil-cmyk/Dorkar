import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  try {
    const user = await requireAuth();
    const reviews = await prisma.review.findMany({
      where: { userId: user.id },
      include: { product: { select: { name: true, slug: true, images: true } } },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ user, reviews });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuth();
    const { name, phone, currentPassword, newPassword } = await req.json();

    const updateData: { name?: string; phone?: string | null; passwordHash?: string } = {};
    if (name && String(name).trim().length >= 2) updateData.name = String(name).trim();
    if (phone !== undefined) updateData.phone = phone ? String(phone).trim() : null;

    if (newPassword) {
      if (String(newPassword).length < 6) {
        return NextResponse.json({ error: "New password must be at least 6 characters." }, { status: 400 });
      }
      const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
      if (!dbUser || !(await bcrypt.compare(String(currentPassword || ""), dbUser.passwordHash))) {
        return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
      }
      updateData.passwordHash = await bcrypt.hash(String(newPassword), 10);
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: updateData,
      select: { id: true, name: true, email: true, phone: true, role: true, isVerified: true },
    });
    return NextResponse.json({ user: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update profile." }, { status: 500 });
  }
}
