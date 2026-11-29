import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  let user;
  try {
    user = await requireAuth();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sinceParam = req.nextUrl.searchParams.get("since") || req.headers.get("last-event-id");
  let lastSeenAt = sinceParam && !Number.isNaN(Date.parse(sinceParam))
    ? new Date(sinceParam)
    : new Date();

  const encoder = new TextEncoder();
  let closed = false;

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (event: string, data: unknown, id?: string) => {
        if (closed) return;
        let payload = "";
        if (id) payload += `id: ${id}\n`;
        payload += `event: ${event}\n`;
        payload += `data: ${JSON.stringify(data)}\n\n`;
        controller.enqueue(encoder.encode(payload));
      };

      // Initial sync
      try {
        const unreadCount = await prisma.notification.count({
          where: { userId: user.id, isRead: false },
        });
        sendEvent("sync", { unreadCount, timestamp: new Date().toISOString() });
      } catch {
        // ignore initial sync error
      }

      const maxDurationMs = 50_000; // close cleanly before serverless timeout; EventSource auto-reconnects
      const startTime = Date.now();

      const interval = setInterval(async () => {
        if (closed) {
          clearInterval(interval);
          return;
        }
        if (Date.now() - startTime >= maxDurationMs) {
          clearInterval(interval);
          closed = true;
          try {
            controller.close();
          } catch {
            // ignore
          }
          return;
        }

        try {
          const [newNotifications, unreadCount] = await Promise.all([
            prisma.notification.findMany({
              where: {
                userId: user.id,
                createdAt: { gt: lastSeenAt },
              },
              orderBy: { createdAt: "asc" },
              take: 20,
            }),
            prisma.notification.count({
              where: { userId: user.id, isRead: false },
            }),
          ]);

          for (const notif of newNotifications) {
            if (notif.createdAt > lastSeenAt) {
              lastSeenAt = notif.createdAt;
            }
            sendEvent(
              "notification",
              { notification: notif, unreadCount },
              notif.createdAt.toISOString()
            );
          }

          if (newNotifications.length === 0) {
            controller.enqueue(encoder.encode(`: keepalive ${Date.now()}\n\n`));
          }
        } catch {
          // keep stream alive on transient DB error
        }
      }, 3000);

      req.signal.addEventListener("abort", () => {
        closed = true;
        clearInterval(interval);
        try {
          controller.close();
        } catch {
          // ignore
        }
      });
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
