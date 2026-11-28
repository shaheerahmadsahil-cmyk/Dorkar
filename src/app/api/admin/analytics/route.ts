import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";

export async function GET() {
  try {
    await requirePermission("analytics");

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      totalOrders,
      pendingOrders,
      deliveredOrders,
      cancelledOrders,
      totalCustomers,
      totalProducts,
      orders,
      lowStockProducts,
      recentOrders,
      topProducts,
      shipments,
    ] = await Promise.all([
      prisma.order.count(),
      prisma.order.count({ where: { status: "PENDING" } }),
      prisma.order.count({ where: { status: "DELIVERED" } }),
      prisma.order.count({ where: { status: "CANCELLED" } }),
      prisma.user.count({ where: { role: "CUSTOMER" } }),
      prisma.product.count(),
      prisma.order.findMany({
        where: { status: { notIn: ["CANCELLED", "RETURNED", "REFUNDED"] } },
        select: { totalAmount: true, createdAt: true, paymentMethod: true, paymentStatus: true },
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
      prisma.courierShipment.findMany({
        select: { provider: true, codAmount: true, codCollected: true, isReturn: true },
      }),
    ]);

    const totalSales = orders.reduce((sum, o) => sum + o.totalAmount, 0);
    const todaySales = orders
      .filter((o) => o.createdAt >= startOfToday)
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const monthlySales = orders
      .filter((o) => o.createdAt >= startOfMonth)
      .reduce((sum, o) => sum + o.totalAmount, 0);

    const codTotalExpected = shipments.reduce((s, x) => s + x.codAmount, 0);
    const codTotalCollected = shipments.filter((x) => x.codCollected).reduce((s, x) => s + x.codAmount, 0);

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
      todaySales: Math.round(todaySales),
      monthlySales: Math.round(monthlySales),
      totalOrders,
      pendingOrders,
      deliveredOrders,
      cancelledOrders,
      totalCustomers,
      totalProducts,
      codReconciliation: {
        expected: Math.round(codTotalExpected),
        collected: Math.round(codTotalCollected),
        pending: Math.round(Math.max(0, codTotalExpected - codTotalCollected)),
        totalParcels: shipments.length,
        returnedParcels: shipments.filter((s) => s.isReturn).length,
      },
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
