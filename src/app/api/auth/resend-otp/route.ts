import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  generateOtp,
  hashOtp,
  OTP_EXPIRY_MINUTES,
  OTP_RESEND_COOLDOWN_SECONDS,
} from "@/lib/otp";
import { EmailDeliveryError, sendOtpEmail } from "@/lib/email";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    if (!checkRateLimit(`resend-otp-ip:${ip}`, 10, 15 * 60_000)) {
      return NextResponse.json(
        { error: "Too many OTP requests. Please wait a few minutes and try again." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const currentUser = await getCurrentUser();
    const targetEmail = String(body.email || currentUser?.email || "").toLowerCase().trim();

    if (!targetEmail) {
      return NextResponse.json({ error: "Email address is required." }, { status: 400 });
    }

    if (!checkRateLimit(`resend-otp-email:${targetEmail}`, 5, 15 * 60_000)) {
      return NextResponse.json(
        { error: "Too many OTP requests for this email. Please try again later." },
        { status: 429 }
      );
    }

    const user = await prisma.user.findUnique({ where: { email: targetEmail } });
    if (!user) {
      return NextResponse.json({ error: "No account found with this email." }, { status: 404 });
    }

    if (user.isVerified) {
      return NextResponse.json({ error: "This account is already verified. You can sign in." }, { status: 400 });
    }

    if (user.otpLastSentAt) {
      const elapsedSeconds = Math.floor((Date.now() - user.otpLastSentAt.getTime()) / 1000);
      if (elapsedSeconds < OTP_RESEND_COOLDOWN_SECONDS) {
        const retryAfterSeconds = OTP_RESEND_COOLDOWN_SECONDS - elapsedSeconds;
        return NextResponse.json(
          {
            error: `Please wait ${retryAfterSeconds} seconds before requesting a new OTP.`,
            retryAfterSeconds,
          },
          { status: 429 }
        );
      }
    }

    const otp = generateOtp();
    const hashedOtp = hashOtp(user.id, user.email, otp);
    const otpExpiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
    const otpLastSentAt = new Date();

    await prisma.user.update({
      where: { id: user.id },
      data: {
        otpCode: hashedOtp,
        otpExpiresAt,
        otpLastSentAt,
        otpAttempts: 0,
      },
    });

    try {
      await sendOtpEmail({
        to: user.email,
        name: user.name,
        otp,
        expiresMinutes: OTP_EXPIRY_MINUTES,
      });
    } catch (emailErr) {
      const message =
        emailErr instanceof EmailDeliveryError
          ? emailErr.message
          : "Failed to send verification email. Please try again later.";
      return NextResponse.json({ error: message }, { status: 502 });
    }

    return NextResponse.json({
      message: "A new 6-digit verification code has been sent to your email.",
      cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    });
  } catch (err) {
    console.error("Resend OTP error:", err);
    return NextResponse.json({ error: "Failed to resend OTP." }, { status: 500 });
  }
}
