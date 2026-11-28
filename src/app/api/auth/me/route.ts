import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, AUTH_COOKIE, signToken } from "@/lib/auth";
import { normalizeOtp, OTP_MAX_ATTEMPTS, verifyOtpHash } from "@/lib/otp";
import { checkRateLimit } from "@/lib/rate-limit";

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ user });
}

export async function POST(req: NextRequest) {
  // Verify OTP for current or specified email
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    if (!checkRateLimit(`verify-otp:${ip}`, 20, 15 * 60_000)) {
      return NextResponse.json({ error: "Too many verification attempts. Please try again later." }, { status: 429 });
    }

    const body = await req.json();
    const currentUser = await getCurrentUser();
    const targetEmail = String(body.email || currentUser?.email || "").toLowerCase().trim();
    const cleanOtp = normalizeOtp(body.otp);

    if (!targetEmail || !cleanOtp) {
      return NextResponse.json({ error: "Email and OTP code are required." }, { status: 400 });
    }

    if (!/^\d{6}$/.test(cleanOtp)) {
      return NextResponse.json({ error: "Please enter a valid 6-digit OTP code." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email: targetEmail } });
    if (!user) {
      return NextResponse.json({ error: "Invalid OTP code." }, { status: 400 });
    }

    if (user.isVerified) {
      return NextResponse.json({
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          isVerified: true,
        },
        message: "Account is already verified.",
      });
    }

    if (!user.otpCode || !user.otpExpiresAt) {
      return NextResponse.json({ error: "No active OTP found. Please request a new OTP." }, { status: 400 });
    }

    if (user.otpExpiresAt.getTime() < Date.now()) {
      return NextResponse.json({ error: "OTP code has expired. Please request a new one." }, { status: 400 });
    }

    if (user.otpAttempts >= OTP_MAX_ATTEMPTS) {
      await prisma.user.update({
        where: { id: user.id },
        data: { otpCode: null, otpExpiresAt: null },
      });
      return NextResponse.json(
        { error: "Too many invalid OTP attempts. Please request a new OTP." },
        { status: 429 }
      );
    }

    const isValid = verifyOtpHash(user.id, user.email, cleanOtp, user.otpCode);
    if (!isValid) {
      await prisma.user.update({
        where: { id: user.id },
        data: { otpAttempts: { increment: 1 } },
      });
      return NextResponse.json({ error: "Invalid OTP code." }, { status: 400 });
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { isVerified: true, otpCode: null, otpExpiresAt: null, otpAttempts: 0 },
      select: { id: true, name: true, email: true, phone: true, role: true, isVerified: true },
    });

    const token = await signToken({ userId: updated.id, email: updated.email, role: updated.role });
    const res = NextResponse.json({ user: updated, message: "Account verified successfully." });
    res.cookies.set(AUTH_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: req.nextUrl.protocol === "https:",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    console.error("OTP verification error:", err);
    return NextResponse.json({ error: "Verification failed." }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(AUTH_COOKIE);
  return res;
}
