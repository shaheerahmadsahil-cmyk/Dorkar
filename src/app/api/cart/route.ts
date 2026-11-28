import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { CART_SESSION_COOKIE, generateCartSessionId, getCartSessionId, getCurrentUser } from "@/lib/auth";

async function loadCart(userId?: string, sessionId?: string | null) {
  if (!userId && !sessionId) return [];
  return prisma.cartItem.findMany({
    where: {
      ...(userId ? { userId } : { sessionId: sessionId! }),
      product: { isActive: true, approvalStatus: "APPROVED" },
    },
    include: {
      product: {
        select: {
          id: true,
          name: true,
          nameBn: true,
          slug: true,
          sku: true,
          regularPrice: true,
          discountPrice: true,
          stock: true,
          unit: true,
          images: true,
          isActive: true,
          store: {
            select: {
              id: true,
              name: true,
              slug: true,
              shippingFee: true,
              freeShippingMin: true,
              codEnabled: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    const sessionId = await getCartSessionId();
    const items = await loadCart(user?.id, sessionId);
    const subtotal = items.reduce((sum, item) => {
      const price = item.product.discountPrice ?? item.product.regularPrice;
      return sum + price * item.quantity;
    }, 0);
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
    return NextResponse.json({ items, subtotal, itemCount });
  } catch {
    return NextResponse.json({ error: "Failed to load cart." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { productId, quantity = 1 } = await req.json();
    if (!productId || quantity < 1) {
      return NextResponse.json({ error: "Invalid product or quantity." }, { status: 400 });
    }

    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product || !product.isActive || product.approvalStatus !== "APPROVED") {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }
    if (product.stock < 1) {
      return NextResponse.json({ error: "Product is out of stock." }, { status: 400 });
    }

    const user = await getCurrentUser();
    let sessionId = await getCartSessionId();
    let setNewCookie = false;

    if (!user && !sessionId) {
      sessionId = generateCartSessionId();
      setNewCookie = true;
    }

    if (user) {
      const existing = await prisma.cartItem.findUnique({
        where: { userId_productId: { userId: user.id, productId } },
      });
      const nextQty = Math.min(product.stock, (existing?.quantity ?? 0) + Number(quantity));
      if (existing) {
        await prisma.cartItem.update({ where: { id: existing.id }, data: { quantity: nextQty } });
      } else {
        await prisma.cartItem.create({ data: { userId: user.id, productId, quantity: nextQty } });
      }
    } else if (sessionId) {
      const existing = await prisma.cartItem.findUnique({
        where: { sessionId_productId: { sessionId, productId } },
      });
      const nextQty = Math.min(product.stock, (existing?.quantity ?? 0) + Number(quantity));
      if (existing) {
        await prisma.cartItem.update({ where: { id: existing.id }, data: { quantity: nextQty } });
      } else {
        await prisma.cartItem.create({ data: { sessionId, productId, quantity: nextQty } });
      }
    }

    const items = await loadCart(user?.id, sessionId);
    const subtotal = items.reduce((s, i) => s + (i.product.discountPrice ?? i.product.regularPrice) * i.quantity, 0);
    const itemCount = items.reduce((s, i) => s + i.quantity, 0);

    const res = NextResponse.json({ items, subtotal, itemCount });
    if (setNewCookie && sessionId) {
      res.cookies.set(CART_SESSION_COOKIE, sessionId, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    return res;
  } catch (err) {
    console.error("Cart POST error:", err);
    return NextResponse.json({ error: "Failed to add to cart." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { itemId, quantity } = await req.json();
    const user = await getCurrentUser();
    const sessionId = await getCartSessionId();

    const item = await prisma.cartItem.findUnique({
      where: { id: itemId },
      include: { product: true },
    });
    if (!item || (user ? item.userId !== user.id : item.sessionId !== sessionId)) {
      return NextResponse.json({ error: "Cart item not found." }, { status: 404 });
    }

    if (quantity <= 0) {
      await prisma.cartItem.delete({ where: { id: item.id } });
    } else {
      const clamped = Math.min(item.product.stock, Number(quantity));
      await prisma.cartItem.update({ where: { id: item.id }, data: { quantity: clamped } });
    }

    const items = await loadCart(user?.id, sessionId);
    const subtotal = items.reduce((s, i) => s + (i.product.discountPrice ?? i.product.regularPrice) * i.quantity, 0);
    const itemCount = items.reduce((s, i) => s + i.quantity, 0);
    return NextResponse.json({ items, subtotal, itemCount });
  } catch {
    return NextResponse.json({ error: "Failed to update cart." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const itemId = req.nextUrl.searchParams.get("itemId");
    const user = await getCurrentUser();
    const sessionId = await getCartSessionId();

    if (itemId) {
      const item = await prisma.cartItem.findUnique({ where: { id: itemId } });
      if (item && (user ? item.userId === user.id : item.sessionId === sessionId)) {
        await prisma.cartItem.delete({ where: { id: itemId } });
      }
    } else if (user || sessionId) {
      await prisma.cartItem.deleteMany({
        where: user ? { userId: user.id } : { sessionId: sessionId! },
      });
    }

    const items = await loadCart(user?.id, sessionId);
    const subtotal = items.reduce((s, i) => s + (i.product.discountPrice ?? i.product.regularPrice) * i.quantity, 0);
    const itemCount = items.reduce((s, i) => s + i.quantity, 0);
    return NextResponse.json({ items, subtotal, itemCount });
  } catch {
    return NextResponse.json({ error: "Failed to remove item." }, { status: 500 });
  }
}
