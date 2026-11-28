import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const productCount = await prisma.product.count();
    return NextResponse.json({
      ok: true,
      db: "connected",
      productCount,
      hasDbUrl: Boolean(
        process.env.DATABASE_URL ||
          process.env.PRISMA_DATABASE_URL ||
          process.env.POSTGRES_URL ||
          process.env.DATABASE_URL_POOLED
      ),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "DB error";
    return NextResponse.json({ ok: false, db: "error", message: message.slice(0, 200) }, { status: 500 });
  }
}
