import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  try {
    await requireAdmin();

    const [
      totalOrders,
      totalCustomers,
      totalProducts,
      orders,
      lowStockProducts,
      recentOrders,
      topProducts,
    ] = await Promise.all([
      prisma.order.count(),
      prisma.user.count({ where: { role: "CUSTOMER" } }),
      prisma.product.count(),
      prisma.order.findMany({
        where: { status: { notIn: ["CANCELLED", "RETURNED"] } },
        select: { totalAmount: true, createdAt: true },
      }),
      prisma.product.findMany({
        where: { stock: { lte: 10 }, isActive: true },
        select: { id: true, name: true, sku: true, stock: true, lowStockThreshold: true },
        orderBy: { stock: "asc" },
        take: 10,
      }),
      prisma.order.findMany({
        include: { items: true },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      prisma.product.findMany({
        orderBy: { soldCount: "desc" },
        select: { id: true, name: true, soldCount: true, stock: true, regularPrice: true, discountPrice: true },
        take: 5,
      }),
    ]);

    const totalSales = orders.reduce((sum, o) => sum + o.totalAmount, 0);

    // 7-day revenue chart
    const dailyRevenueMap = new Map<string, number>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      dailyRevenueMap.set(d.toISOString().slice(0, 10), 0);
    }
    for (const o of orders) {
      const key = o.createdAt.toISOString().slice(0, 10);
      if (dailyRevenueMap.has(key)) {
        dailyRevenueMap.set(key, (dailyRevenueMap.get(key) ?? 0) + o.totalAmount);
      }
    }
    const revenueChart = Array.from(dailyRevenueMap.entries()).map(([date, revenue]) => ({
      date,
      label: date.slice(5),
      revenue: Math.round(revenue),
    }));

    return NextResponse.json({
      totalSales: Math.round(totalSales),
      totalOrders,
      totalCustomers,
      totalProducts,
      lowStockProducts,
      recentOrders,
      topProducts,
      revenueChart,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (err instanceof Error && err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("Analytics error:", err);
    return NextResponse.json({ error: "Failed to load analytics." }, { status: 500 });
  }
}
