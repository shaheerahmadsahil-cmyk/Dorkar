import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const [areas, slotsSetting] = await Promise.all([
      prisma.deliveryArea.findMany({
        where: { isActive: true },
        orderBy: [{ district: "asc" }, { area: "asc" }],
      }),
      prisma.siteSetting.findUnique({ where: { key: "delivery_slots" } }),
    ]);

    return NextResponse.json({
      areas,
      slots: (slotsSetting?.value as string[]) ?? [
        "Morning (9:00 AM - 12:00 PM)",
        "Afternoon (12:00 PM - 4:00 PM)",
        "Evening (4:00 PM - 8:00 PM)",
      ],
    });
  } catch {
    return NextResponse.json({ error: "Failed to load delivery areas." }, { status: 500 });
  }
}
