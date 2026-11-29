import { prisma } from "./prisma";
import { sendPushToUser } from "./push";

export async function dispatchNotification(params: {
  userId: string;
  email?: string | null;
  phone?: string | null;
  title: string;
  message: string;
  type?: "ORDER" | "MESSAGE" | "PAYMENT" | "COURIER" | "RETURN" | "STORE";
  link?: string;
  orderId?: string;
  idempotencyKey?: string;
  pushBody?: string;
}) {
  // 1. Idempotent persistent in-app notification
  if (params.idempotencyKey) {
    const existing = await prisma.notification.findUnique({
      where: { idempotencyKey: params.idempotencyKey },
    });
    if (existing) {
      return existing;
    }
  }

  const notification = await prisma.notification.create({
    data: {
      userId: params.userId,
      orderId: params.orderId || null,
      idempotencyKey: params.idempotencyKey || null,
      title: params.title,
      message: params.message,
      type: params.type || "ORDER",
      link: params.link || null,
    },
  });

  // 2. Web Push notification (non-blocking; failure never deletes in-app notification)
  sendPushToUser({
    userId: params.userId,
    title: params.title,
    body: params.pushBody || params.message,
    url: params.link || "/seller?tab=orders",
    tag: params.orderId ? `dorkar-order-${params.orderId}` : `dorkar-${params.type || "ORDER"}`,
  }).catch((err) => console.error("Push dispatch error:", err));

  // 3. Optional Email via Resend when RESEND_API_KEY is configured
  if (params.email && process.env.RESEND_API_KEY) {
    const domain = process.env.RESEND_EMAIL_DOMAIN?.trim();
    const from =
      process.env.RESEND_FROM_EMAIL?.trim() ||
      (domain ? `DORKAR <no-reply@${domain}>` : "DORKAR <onboarding@resend.dev>");
    fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.email],
        subject: params.title,
        html: `<div style="font-family:sans-serif;padding:16px"><h2>${params.title}</h2><p>${params.message}</p>${
          params.link ? `<p><a href="${process.env.NEXT_PUBLIC_APP_URL || "https://dorkar-alpha.vercel.app"}${params.link}">View on DORKAR</a></p>` : ""
        }</div>`,
      }),
    }).catch((err) => console.error("Resend email error:", err));
  }

  // 4. Optional SMS via Bangladesh SMS provider when SMS_API_URL & SMS_API_KEY are configured
  if (params.phone && process.env.SMS_API_URL && process.env.SMS_API_KEY) {
    fetch(process.env.SMS_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.SMS_API_KEY}`,
      },
      body: JSON.stringify({
        api_key: process.env.SMS_API_KEY,
        senderid: process.env.SMS_SENDER_ID || "DORKAR",
        number: params.phone,
        message: `${params.title}: ${params.message}`,
      }),
    }).catch((err) => console.error("SMS dispatch error:", err));
  }

  return notification;
}
