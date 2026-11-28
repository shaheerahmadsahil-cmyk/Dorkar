import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AUTH_COOKIE, signToken } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { generateOtp, hashOtp, OTP_EXPIRY_MINUTES } from "@/lib/otp";
import { EmailDeliveryError, sendOtpEmail } from "@/lib/email";

const registerSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().min(10).max(20).optional(),
  password: z.string().min(6).max(100),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    if (!checkRateLimit(`register:${ip}`, 10, 15 * 60_000)) {
      return NextResponse.json({ error: "Too many registration attempts. Please try again later." }, { status: 429 });
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      if (!existing.isVerified) {
        return NextResponse.json(
          {
            error: "An unverified account with this email already exists. Please verify your OTP or request a new code.",
            unverified: true,
          },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const otp = generateOtp();
    const otpExpiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
    const otpLastSentAt = new Date();

    const user = await prisma.user.create({
      data: {
        name: parsed.data.name.trim(),
        email,
        phone: parsed.data.phone?.trim() || null,
        passwordHash,
        role: "CUSTOMER",
        isVerified: false,
        otpExpiresAt,
        otpLastSentAt,
        otpAttempts: 0,
      },
      select: { id: true, name: true, email: true, phone: true, role: true, isVerified: true },
    });

    const hashedOtp = hashOtp(user.id, email, otp);
    await prisma.user.update({
      where: { id: user.id },
      data: { otpCode: hashedOtp },
    });

    try {
      await sendOtpEmail({
        to: email,
        name: user.name,
        otp,
        expiresMinutes: OTP_EXPIRY_MINUTES,
      });
    } catch (emailErr) {
      // Remove the newly created unverified user so they are not stuck with 409 on retry
      await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
      const message =
        emailErr instanceof EmailDeliveryError
          ? emailErr.message
          : "Failed to send verification email. Please try again later.";
      return NextResponse.json({ error: message }, { status: 502 });
    }

    const token = await signToken({ userId: user.id, email: user.email, role: "CUSTOMER" });
    const res = NextResponse.json({
      user,
      message: "Account created. A 6-digit verification code has been sent to your email.",
    });

    res.cookies.set(AUTH_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: req.nextUrl.protocol === "https:",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}
