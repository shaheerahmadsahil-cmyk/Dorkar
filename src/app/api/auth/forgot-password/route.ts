import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = body.action as "request" | "reset";

    if (action === "request") {
      const email = String(body.email || "").toLowerCase().trim();
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        return NextResponse.json({ message: "If an account exists, a reset code has been generated." });
      }
      const resetToken = crypto.randomInt(100000, 999999).toString();
      await prisma.user.update({
        where: { id: user.id },
        data: {
          resetToken,
          resetExpiresAt: new Date(Date.now() + 20 * 60 * 1000),
        },
      });
      return NextResponse.json({
        message: "Password reset code generated.",
        devResetHint: process.env.NODE_ENV !== "production" ? resetToken : undefined,
      });
    }

    if (action === "reset") {
      const email = String(body.email || "").toLowerCase().trim();
      const code = String(body.code || "").trim();
      const newPassword = String(body.newPassword || "");
      if (newPassword.length < 6) {
        return NextResponse.json({ error: "Password must be at least 6 characters." }, { status: 400 });
      }
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user || !user.resetToken || user.resetToken !== code || !user.resetExpiresAt || user.resetExpiresAt < new Date()) {
        return NextResponse.json({ error: "Invalid or expired reset code." }, { status: 400 });
      }
      const passwordHash = await bcrypt.hash(newPassword, 10);
      await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash, resetToken: null, resetExpiresAt: null },
      });
      return NextResponse.json({ message: "Password has been reset. You can now sign in." });
    }

    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Password reset failed." }, { status: 500 });
  }
}
