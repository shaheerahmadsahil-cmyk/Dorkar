import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  try {
    await requireAdmin();
    const rows = await prisma.siteSetting.findMany();
    const settings: Record<string, unknown> = {};
    for (const r of rows) settings[r.key] = r.value;
    return NextResponse.json({ settings });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireAdmin();
    const { key, value } = await req.json();
    if (!key) return NextResponse.json({ error: "Setting key required." }, { status: 400 });
    const setting = await prisma.siteSetting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
    return NextResponse.json({ setting });
  } catch {
    return NextResponse.json({ error: "Failed to save setting." }, { status: 500 });
  }
}
