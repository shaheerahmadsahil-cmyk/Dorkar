import nodemailer from "nodemailer";

export class EmailDeliveryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmailDeliveryError";
  }
}

interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  text: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function sendEmail({ to, subject, html, text }: SendEmailParams): Promise<void> {
  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS;
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpSecure = process.env.SMTP_SECURE === "true" || smtpPort === 465;
  const smtpFrom = process.env.SMTP_FROM?.trim() || (smtpUser ? `DORKAR <${smtpUser}>` : "");

  if (smtpHost && smtpUser && smtpPass) {
    if (!smtpFrom) {
      throw new EmailDeliveryError("Email sender address (SMTP_FROM) is not configured.");
    }

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
      ...(smtpPort === 587 && !smtpSecure ? { requireTLS: true } : {}),
    });

    try {
      await transporter.sendMail({
        from: smtpFrom,
        to,
        subject,
        html,
        text,
      });
      return;
    } catch (err: unknown) {
      const code = typeof err === "object" && err && "code" in err ? String((err as { code?: unknown }).code) : "SMTP_ERROR";
      const msg = err instanceof Error ? err.message : "Unknown SMTP error";
      console.error(`[Email] SMTP delivery failed (${code}): ${msg}`);
      throw new EmailDeliveryError("Unable to send verification email via SMTP. Please check email configuration or try again later.");
    }
  }

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const domain = process.env.RESEND_EMAIL_DOMAIN?.trim();
    const from =
      process.env.RESEND_FROM_EMAIL?.trim() ||
      (domain ? `DORKAR <no-reply@${domain}>` : "DORKAR <onboarding@resend.dev>");
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [to],
          subject,
          html,
          text,
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        console.error(`[Email] Resend delivery failed (${res.status}): ${errBody}`);
        throw new EmailDeliveryError("Unable to send verification email. Email provider rejected the request.");
      }
      return;
    } catch (err: unknown) {
      if (err instanceof EmailDeliveryError) throw err;
      const msg = err instanceof Error ? err.message : "Network error";
      console.error(`[Email] Resend request error: ${msg}`);
      throw new EmailDeliveryError("Unable to reach the email delivery service. Please try again later.");
    }
  }

  console.error("[Email] No email provider configured (missing SMTP_HOST/SMTP_USER/SMTP_PASS and RESEND_API_KEY).");
  throw new EmailDeliveryError(
    "Email delivery is not configured on the server. Please contact the administrator to configure SMTP or Resend."
  );
}

export async function sendOtpEmail(params: {
  to: string;
  name: string;
  otp: string;
  expiresMinutes: number;
}): Promise<void> {
  const safeName = escapeHtml(params.name || "Customer");
  const safeOtp = escapeHtml(params.otp);
  const subject = `${params.otp} is your DORKAR verification code`;

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Verify your DORKAR account</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;box-shadow:0 4px 12px rgba(0,0,0,0.05);">
          <tr>
            <td style="background:#111827;padding:24px 28px;text-align:left;">
              <div style="font-size:22px;font-weight:900;letter-spacing:-0.5px;color:#ffffff;">
                দরকার <span style="color:#f97316;">DORKAR</span>
              </div>
              <div style="font-size:12px;color:#9ca3af;margin-top:4px;">Bangladesh's Trusted Multi-Vendor Marketplace</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#111827;">Verify your email address</h1>
              <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#4b5563;">
                Hi ${safeName},<br />
                Thank you for registering on DORKAR. Enter the 6-digit verification code below on the verification page to activate your account:
              </p>
              <div style="margin:24px 0;padding:20px;background:#fff7ed;border:1px dashed #fb923c;border-radius:12px;text-align:center;">
                <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1.2px;color:#c2410c;margin-bottom:6px;">Your Verification Code</div>
                <div style="font-size:34px;font-weight:900;letter-spacing:8px;color:#111827;font-family:'Courier New',Courier,monospace;">${safeOtp}</div>
              </div>
              <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#4b5563;">
                This code will expire in <strong>${params.expiresMinutes} minutes</strong> and can only be used once.
              </p>
              <div style="background:#fef2f2;border-left:4px solid #ef4444;padding:12px 14px;border-radius:6px;font-size:12px;line-height:1.5;color:#991b1b;">
                <strong>Security Warning:</strong> Never share this verification code with anyone. DORKAR staff will never ask for your OTP, password, or payment PIN.
              </div>
            </td>
          </tr>
          <tr>
            <td style="background:#f9fafb;padding:16px 28px;border-top:1px solid #e5e7eb;font-size:11px;color:#6b7280;text-align:center;">
              If you did not create a DORKAR account, you can safely ignore this email.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();

  const text = [
    "DORKAR — Verify your email address",
    "",
    `Hi ${params.name || "Customer"},`,
    "",
    `Your 6-digit DORKAR verification code is: ${params.otp}`,
    "",
    `Enter this code on the verification page. It expires in ${params.expiresMinutes} minutes.`,
    "",
    "SECURITY WARNING: Never share this OTP with anyone. DORKAR staff will never ask for your OTP.",
  ].join("\n");

  await sendEmail({
    to: params.to,
    subject,
    html,
    text,
  });
}
