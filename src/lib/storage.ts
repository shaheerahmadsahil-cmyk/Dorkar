import crypto from "crypto";
import { prisma } from "./prisma";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const MAX_SIZE_BYTES = 3 * 1024 * 1024; // 3MB

export async function uploadImageFile(file: File, userId?: string): Promise<{ url: string }> {
  const mime = (file.type || "").toLowerCase();
  if (!ALLOWED_TYPES.has(mime)) {
    throw new Error("Unsupported image format. Please upload JPG, JPEG, PNG, or WEBP.");
  }
  if (file.size <= 0 || file.size > MAX_SIZE_BYTES) {
    throw new Error("Image must be between 1 byte and 3MB.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  // Optional Cloudinary integration when credentials are configured
  if (
    process.env.STORAGE_PROVIDER === "cloudinary" &&
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  ) {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signatureBase = `timestamp=${timestamp}${process.env.CLOUDINARY_API_SECRET}`;
    const signature = crypto.createHash("sha1").update(signatureBase).digest("hex");

    const formData = new FormData();
    formData.append("file", new Blob([buffer], { type: mime }), file.name);
    formData.append("api_key", process.env.CLOUDINARY_API_KEY);
    formData.append("timestamp", timestamp);
    formData.append("signature", signature);

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`,
      { method: "POST", body: formData }
    );
    const data = await res.json();
    if (!res.ok || !data.secure_url) {
      throw new Error(data?.error?.message || "Cloudinary upload failed.");
    }
    return { url: data.secure_url };
  }

  // Persistent PostgreSQL MediaAsset storage (works on Vercel serverless & all devices)
  const asset = await prisma.mediaAsset.create({
    data: {
      filename: file.name.slice(0, 120) || "upload.jpg",
      mimeType: mime === "image/jpg" ? "image/jpeg" : mime,
      size: file.size,
      data: buffer,
      userId: userId || null,
    },
    select: { id: true },
  });

  return { url: `/api/media/${asset.id}` };
}
