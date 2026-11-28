import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { Role } from "@prisma/client";
import { prisma } from "./prisma";
import crypto from "crypto";

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "dorkar-superstore-dev-secret-change-in-production-2026"
);

export const AUTH_COOKIE = "dorkar_token";
export const CART_SESSION_COOKIE = "dorkar_cart_session";

export type AdminPermission =
  | "analytics"
  | "products"
  | "orders"
  | "categories"
  | "marketing"
  | "delivery"
  | "customers"
  | "couriers"
  | "payments"
  | "returns"
  | "sellers"
  | "withdrawals"
  | "disputes"
  | "settings"
  | "users";

const ADMIN_ROLES: Role[] = [
  Role.ADMIN,
  Role.SUPER_ADMIN,
  Role.MANAGER,
  Role.ORDER_MANAGER,
  Role.PRODUCT_MANAGER,
  Role.SUPPORT_STAFF,
];

const ROLE_PERMISSIONS: Record<string, AdminPermission[] | "*"> = {
  ADMIN: "*",
  SUPER_ADMIN: "*",
  MANAGER: [
    "analytics",
    "orders",
    "products",
    "categories",
    "marketing",
    "delivery",
    "customers",
    "couriers",
    "payments",
    "returns",
    "sellers",
    "withdrawals",
    "disputes",
  ],
  ORDER_MANAGER: ["analytics", "orders", "couriers", "returns", "delivery"],
  PRODUCT_MANAGER: ["analytics", "products", "categories", "marketing"],
  SUPPORT_STAFF: ["orders", "customers", "returns", "disputes"],
};

export function isAdminRole(role: string | Role): boolean {
  return ADMIN_ROLES.includes(role as Role);
}

export function hasPermission(role: string | Role, perm: AdminPermission): boolean {
  const allowed = ROLE_PERMISSIONS[String(role)];
  if (!allowed) return false;
  if (allowed === "*") return true;
  return allowed.includes(perm);
}

export interface JwtPayload {
  userId: string;
  email: string;
  role: Role;
}

export async function signToken(payload: JwtPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(JWT_SECRET);
}

export async function verifyToken(token: string): Promise<JwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    const role = (payload.role as Role) || Role.CUSTOMER;
    return {
      userId: String(payload.userId),
      email: String(payload.email),
      role,
    };
  } catch {
    return null;
  }
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE)?.value;
  if (!token) return null;

  const payload = await verifyToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      isVerified: true,
      lastActiveAt: true,
      createdAt: true,
      store: {
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
          isVerified: true,
        },
      },
    },
  });

  if (user) {
    // Non-blocking heartbeat update
    prisma.user
      .update({ where: { id: user.id }, data: { lastActiveAt: new Date() } })
      .catch(() => {});
  }

  return user;
}

export async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}

export async function requireSeller() {
  const user = await requireAuth();
  const store = await prisma.store.findUnique({ where: { ownerId: user.id } });
  if (!store) {
    throw new Error("NO_STORE");
  }
  return { user, store };
}

export async function requireAdmin() {
  const user = await requireAuth();
  if (!isAdminRole(user.role)) {
    throw new Error("FORBIDDEN");
  }
  return user;
}

export async function requirePermission(perm: AdminPermission) {
  const user = await requireAdmin();
  if (!hasPermission(user.role, perm)) {
    throw new Error("FORBIDDEN");
  }
  return user;
}

export async function getCartSessionId(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(CART_SESSION_COOKIE)?.value ?? null;
}

export function generateCartSessionId(): string {
  return crypto.randomUUID();
}
