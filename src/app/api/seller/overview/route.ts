import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSeller } from "@/lib/auth";

export async function GET() {
  try {
    const { store } = await requireSeller();

    const [
      orders,
      completedOrders,
      products,
      lowStockProducts,
      transactions,
      withdrawals,
    ] = await Promise.all([
      prisma.order.count({ where: { storeId: store.id } }),
      prisma.order.count({ where: { storeId: store.id, status: "DELIVERED" } }),
      prisma.product.count({ where: { storeId: store.id } }),
      prisma.product.findMany({
        where: { storeId: store.id, stock: { lte: 10 }, isActive: true },
        select: { id: true, name: true, sku: true, stock: true },
        take: 10,
      }),
      prisma.sellerTransaction.findMany({
        where: { storeId: store.id },
        include: { order: { select: { orderNumber: true, status: true, paymentMethod: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.withdrawalRequest.findMany({
        where: { storeId: store.id },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const totalSales = transactions
      .filter((t) => t.status !== "REVERSED")
      .reduce((s, t) => s + t.grossAmount, 0);
    const totalCommission = transactions
      .filter((t) => t.status !== "REVERSED")
      .reduce((s, t) => s + t.commissionAmount, 0);
    const pendingEarnings = transactions
      .filter((t) => t.status === "PENDING")
      .reduce((s, t) => s + t.netAmount, 0);
    const totalAvailableEarned = transactions
      .filter((t) => t.status === "AVAILABLE")
      .reduce((s, t) => s + t.netAmount, 0);

    const withdrawnOrPending = withdrawals
      .filter((w) => w.status !== "REJECTED")
      .reduce((s, w) => s + w.amount, 0);

    const availableBalance = Math.max(0, Math.round(totalAvailableEarned - withdrawnOrPending));

    return NextResponse.json({
      store,
      stats: {
        totalSales: Math.round(totalSales),
        totalCommission: Math.round(totalCommission),
        pendingEarnings: Math.round(pendingEarnings),
        availableBalance,
        totalOrders: orders,
        completedOrders,
        totalProducts: products,
      },
      lowStockProducts,
      transactions,
      withdrawals,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unauthorized";
    return NextResponse.json({ error: msg }, { status: msg === "NO_STORE" ? 403 : 401 });
  }
}
