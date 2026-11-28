import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { dispatchNotification } from "@/lib/notifications";

const sendSchema = z.object({
  conversationId: z.string().optional(),
  storeId: z.string().optional(),
  productId: z.string().optional(),
  text: z.string().min(1).max(2000),
  imageUrl: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    const conversationId = req.nextUrl.searchParams.get("conversationId");
    const myStore = await prisma.store.findUnique({ where: { ownerId: user.id } });

    if (conversationId) {
      const conv = await prisma.conversation.findUnique({
        where: { id: conversationId },
        include: {
          customer: { select: { id: true, name: true, lastActiveAt: true } },
          store: {
            select: {
              id: true,
              name: true,
              slug: true,
              logoUrl: true,
              ownerId: true,
              owner: { select: { lastActiveAt: true } },
            },
          },
          product: { select: { id: true, name: true, slug: true, images: true } },
          messages: {
            orderBy: { createdAt: "asc" },
            include: { sender: { select: { id: true, name: true } } },
          },
        },
      });

      if (!conv) {
        return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
      }

      // Strict isolation: only customer or store owner can read
      const isCustomer = conv.customerId === user.id;
      const isSeller = conv.store.ownerId === user.id;
      if (!isCustomer && !isSeller) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      // Mark unread messages as read
      await prisma.message.updateMany({
        where: { conversationId: conv.id, senderId: { not: user.id }, isRead: false },
        data: { isRead: true },
      });
      await prisma.conversation.update({
        where: { id: conv.id },
        data: isSeller ? { sellerUnread: 0 } : { customerUnread: 0 },
      });

      return NextResponse.json({ conversation: conv });
    }

    const conversations = await prisma.conversation.findMany({
      where: {
        OR: [
          { customerId: user.id },
          ...(myStore ? [{ storeId: myStore.id }] : []),
        ],
      },
      include: {
        customer: { select: { id: true, name: true, lastActiveAt: true } },
        store: {
          select: {
            id: true,
            name: true,
            slug: true,
            logoUrl: true,
            ownerId: true,
            owner: { select: { lastActiveAt: true } },
          },
        },
        product: { select: { id: true, name: true, slug: true } },
      },
      orderBy: { lastMessageAt: "desc" },
    });

    const unreadTotal = conversations.reduce((sum, c) => {
      return sum + (c.store.ownerId === user.id ? c.sellerUnread : c.customerUnread);
    }, 0);

    return NextResponse.json({ conversations, unreadTotal });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (!checkRateLimit(`msg:${user.id}`, 40, 60_000)) {
      return NextResponse.json({ error: "Too many messages. Please slow down." }, { status: 429 });
    }

    const body = await req.json();
    const parsed = sendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid message." }, { status: 400 });
    }

    const { conversationId, storeId, productId, text, imageUrl } = parsed.data;
    if (imageUrl && !imageUrl.startsWith("/api/media/") && !imageUrl.startsWith("/uploads/") && !imageUrl.startsWith("https://")) {
      return NextResponse.json({ error: "Invalid attachment URL." }, { status: 400 });
    }

    let conv;
    if (conversationId) {
      conv = await prisma.conversation.findUnique({
        where: { id: conversationId },
        include: { store: { include: { owner: true } }, customer: true },
      });
      if (!conv) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
      if (conv.customerId !== user.id && conv.store.ownerId !== user.id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    } else {
      if (!storeId) return NextResponse.json({ error: "Store ID is required." }, { status: 400 });
      const store = await prisma.store.findUnique({ where: { id: storeId }, include: { owner: true } });
      if (!store) return NextResponse.json({ error: "Store not found." }, { status: 404 });
      if (store.ownerId === user.id) {
        return NextResponse.json({ error: "You cannot message your own store." }, { status: 400 });
      }

      conv = await prisma.conversation.upsert({
        where: { customerId_storeId: { customerId: user.id, storeId } },
        update: { ...(productId ? { productId } : {}) },
        create: { customerId: user.id, storeId, productId: productId || null },
        include: { store: { include: { owner: true } }, customer: true },
      });
    }

    const isSenderSeller = conv.store.ownerId === user.id;

    const message = await prisma.message.create({
      data: {
        conversationId: conv.id,
        senderId: user.id,
        text: text.trim(),
        imageUrl: imageUrl || null,
      },
      include: { sender: { select: { id: true, name: true } } },
    });

    await prisma.conversation.update({
      where: { id: conv.id },
      data: {
        lastMessage: text.trim().slice(0, 120),
        lastMessageAt: new Date(),
        ...(isSenderSeller ? { customerUnread: { increment: 1 } } : { sellerUnread: { increment: 1 } }),
      },
    });

    // Notify recipient
    const recipient = isSenderSeller ? conv.customer : conv.store.owner;
    await dispatchNotification({
      userId: recipient.id,
      email: recipient.email,
      title: `New message from ${isSenderSeller ? conv.store.name : user.name}`,
      message: text.trim().slice(0, 140),
      type: "MESSAGE",
      link: isSenderSeller ? "/account?tab=messages" : "/seller?tab=messages",
    });

    return NextResponse.json({ message, conversationId: conv.id });
  } catch (err) {
    console.error("Message POST error:", err);
    return NextResponse.json({ error: "Failed to send message." }, { status: 500 });
  }
}
