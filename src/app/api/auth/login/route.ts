import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AUTH_COOKIE, CART_SESSION_COOKIE, signToken } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    if (!checkRateLimit(`login-ip:${ip}`, 20, 15 * 60_000)) {
      return NextResponse.json({ error: "Too many login attempts. Please wait a few minutes." }, { status: 429 });
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid email and password are required." }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase().trim();
    if (!checkRateLimit(`login-email:${email}`, 10, 15 * 60_000)) {
      return NextResponse.json({ error: "Too many login attempts for this account. Please try again later." }, { status: 429 });
    }
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }
    if (!user.isActive || user.isSuspended) {
      return NextResponse.json({ error: "This account has been suspended or deactivated." }, { status: 403 });
    }

    // Merge guest cart items into user cart if session cookie exists
    const guestSessionId = req.cookies.get(CART_SESSION_COOKIE)?.value;
    if (guestSessionId) {
      const guestItems = await prisma.cartItem.findMany({ where: { sessionId: guestSessionId } });
      for (const item of guestItems) {
        const existingUserItem = await prisma.cartItem.findUnique({
          where: { userId_productId: { userId: user.id, productId: item.productId } },
        });
        if (existingUserItem) {
          await prisma.cartItem.update({
            where: { id: existingUserItem.id },
            data: { quantity: existingUserItem.quantity + item.quantity },
          });
          await prisma.cartItem.delete({ where: { id: item.id } });
        } else {
          await prisma.cartItem.update({
            where: { id: item.id },
            data: { userId: user.id, sessionId: null },
          });
        }
      }
    }

    const token = await signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    const res = NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isVerified: user.isVerified,
      },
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
    console.error("Login error:", err);
    return NextResponse.json({ error: "Login failed." }, { status: 500 });
  }
}
