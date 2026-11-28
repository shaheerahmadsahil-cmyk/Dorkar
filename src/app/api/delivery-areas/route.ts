import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const [areas, dbSlots, slotsSetting] = await Promise.all([
      prisma.deliveryArea.findMany({
        where: { isActive: true },
        orderBy: [{ district: "asc" }, { area: "asc" }],
      }),
      prisma.deliveryTimeSlot.findMany({
        where: { isActive: true },
        orderBy: { startTime: "asc" },
      }),
      prisma.siteSetting.findUnique({ where: { key: "delivery_slots" } }),
    ]);

    const slots =
      dbSlots.length > 0
        ? dbSlots
            .filter((s) => s.currentOrders < s.maxOrders)
            .map((s) => `${s.name} (${s.startTime} - ${s.endTime})`)
        : ((slotsSetting?.value as string[]) ?? [
            "Morning (9:00 AM - 12:00 PM)",
            "Afternoon (12:00 PM - 4:00 PM)",
            "Evening (4:00 PM - 8:00 PM)",
          ]);

    return NextResponse.json({ areas, slots, detailedSlots: dbSlots });
  } catch {
    return NextResponse.json({ error: "Failed to load delivery areas." }, { status: 500 });
  }
}
