import crypto from "crypto";

export const OTP_EXPIRY_MINUTES = 5;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;
export const OTP_MAX_ATTEMPTS = 5;

function getOtpSecret(): string {
  return process.env.JWT_SECRET || "dorkar-otp-fallback-secret-change-me";
}

export function generateOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function normalizeOtp(input: unknown): string {
  return String(input ?? "").replace(/\s+/g, "").trim();
}

export function hashOtp(userId: string, email: string, otp: string): string {
  const payload = `${userId}:${email.toLowerCase().trim()}:${otp}`;
  return crypto.createHmac("sha256", getOtpSecret()).update(payload).digest("hex");
}

export function verifyOtpHash(userId: string, email: string, otp: string, storedHash: string): boolean {
  if (!storedHash || !/^\d{6}$/.test(otp)) return false;
  const expectedHex = hashOtp(userId, email, otp);
  const actualBuf = Buffer.from(storedHash, "hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}
