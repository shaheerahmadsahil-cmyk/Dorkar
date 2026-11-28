import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { Role, StoreStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AUTH_COOKIE, getCurrentUser, signToken } from "@/lib/auth";
import { slugify } from "@/lib/format";
import { checkRateLimit } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";

const sellerRegisterSchema = z.object({
  fullName: z.string().min(2).max(100),
  phone: z.string().min(10).max(20),
  email: z.string().email(),
  password: z.string().min(6).max(100).optional(),
  storeName: z.string().min(2).max(100),
  storeDescription: z.string().min(10).max(1000),
  storeLogo: z.string().optional(),
  storeBanner: z.string().optional(),
  storeAddress: z.string().min(5).max(300),
  district: z.string().min(2).default("Dhaka"),
  city: z.string().min(2).default("Dhaka"),
  area: z.string().min(2).default("Dhanmondi"),
  businessCategory: z.string().min(2).max(100),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    if (!checkRateLimit(`seller-reg:${ip}`, 10, 60_000)) {
      return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
    }

    const body = await req.json();
    const parsed = sellerRegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const data = parsed.data;
    const email = data.email.toLowerCase().trim();
    const currentUser = await getCurrentUser();

    let userId = currentUser?.id;
    let userRole: Role = Role.SELLER;

    if (!currentUser) {
      if (!data.password) {
        return NextResponse.json({ error: "Password is required for new accounts." }, { status: 400 });
      }
      const existingUser = await prisma.user.findUnique({ where: { email } });
      if (existingUser) {
        return NextResponse.json(
          { error: "An account with this email already exists. Please sign in first to open a store." },
          { status: 409 }
        );
      }
      const passwordHash = await bcrypt.hash(data.password, 10);
      const createdUser = await prisma.user.create({
        data: {
          name: data.fullName.trim(),
          email,
          phone: data.phone.trim(),
          passwordHash,
          role: Role.SELLER,
          isVerified: true,
        },
      });
      userId = createdUser.id;
    } else {
      const existingStore = await prisma.store.findUnique({ where: { ownerId: currentUser.id } });
      if (existingStore) {
        return NextResponse.json({ error: "You already own a store on DORKAR." }, { status: 409 });
      }
      if (currentUser.role === Role.CUSTOMER) {
        await prisma.user.update({ where: { id: currentUser.id }, data: { role: Role.SELLER } });
      } else {
        userRole = currentUser.role as Role;
      }
    }

    const baseSlug = slugify(data.storeName) || `store-${Date.now()}`;
    const slugExists = await prisma.store.findUnique({ where: { slug: baseSlug } });
    const finalSlug = slugExists ? `${baseSlug}-${Math.floor(100 + Math.random() * 900)}` : baseSlug;

    const store = await prisma.store.create({
      data: {
        ownerId: userId!,
        name: data.storeName.trim(),
        slug: finalSlug,
        description: data.storeDescription.trim(),
        logoUrl: data.storeLogo || "/images/products/dorkar-cotton-kitchen-towel-set.svg",
        bannerUrl: data.storeBanner || "/images/banners/hero-fresh-grocery.svg",
        address: data.storeAddress.trim(),
        district: data.district,
        city: data.city,
        area: data.area,
        phone: data.phone.trim(),
        email,
        businessCategory: data.businessCategory.trim(),
        status: StoreStatus.PENDING,
        isVerified: false,
      },
    });

    await logAudit({
      userId: userId!,
      action: "SELLER_REGISTERED",
      entity: "Store",
      entityId: store.id,
      details: { storeName: store.name, slug: store.slug },
      ipAddress: ip,
    });

    const token = await signToken({ userId: userId!, email, role: userRole });
    const res = NextResponse.json({
      store,
      message: "Your free DORKAR store has been created and is awaiting admin approval!",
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
    console.error("Seller register error:", err);
    return NextResponse.json({ error: "Seller registration failed." }, { status: 500 });
  }
}
