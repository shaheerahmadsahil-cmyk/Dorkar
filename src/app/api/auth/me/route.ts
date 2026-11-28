import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, AUTH_COOKIE } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ user });
}

export async function POST(req: NextRequest) {
  // Verify OTP for current or specified email
  try {
    const { email, otp } = await req.json();
    const currentUser = await getCurrentUser();
    const targetEmail = (email || currentUser?.email || "").toLowerCase().trim();
    if (!targetEmail || !otp) {
      return NextResponse.json({ error: "Email and OTP code are required." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email: targetEmail } });
    if (!user || !user.otpCode || user.otpCode !== String(otp).trim()) {
      return NextResponse.json({ error: "Invalid OTP code." }, { status: 400 });
    }
    if (user.otpExpiresAt && user.otpExpiresAt < new Date()) {
      return NextResponse.json({ error: "OTP code has expired. Please request a new one." }, { status: 400 });
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { isVerified: true, otpCode: null, otpExpiresAt: null },
      select: { id: true, name: true, email: true, phone: true, role: true, isVerified: true },
    });

    return NextResponse.json({ user: updated, message: "Account verified successfully." });
  } catch {
    return NextResponse.json({ error: "Verification failed." }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(AUTH_COOKIE);
  return res;
}
