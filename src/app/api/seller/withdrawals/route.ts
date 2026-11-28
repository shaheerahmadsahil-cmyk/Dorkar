import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSeller } from "@/lib/auth";

export async function GET() {
  try {
    const { store } = await requireSeller();
    const withdrawals = await prisma.withdrawalRequest.findMany({
      where: { storeId: store.id },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ withdrawals });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { store } = await requireSeller();
    const { amount, method, accountInfo } = await req.json();
    const reqAmount = Number(amount);

    if (!reqAmount || reqAmount < 100) {
      return NextResponse.json({ error: "Minimum withdrawal amount is ৳100." }, { status: 400 });
    }
    if (!method || !accountInfo) {
      return NextResponse.json({ error: "Payment method and account details are required." }, { status: 400 });
    }

    const [earned, withdrawals] = await Promise.all([
      prisma.sellerTransaction.aggregate({
        where: { storeId: store.id, status: "AVAILABLE" },
        _sum: { netAmount: true },
      }),
      prisma.withdrawalRequest.aggregate({
        where: { storeId: store.id, status: { not: "REJECTED" } },
        _sum: { amount: true },
      }),
    ]);

    const available = (earned._sum.netAmount || 0) - (withdrawals._sum.amount || 0);
    if (reqAmount > available) {
      return NextResponse.json(
        { error: `Insufficient available balance (Available: ৳${Math.round(available)}).` },
        { status: 400 }
      );
    }

    const withdrawal = await prisma.withdrawalRequest.create({
      data: {
        storeId: store.id,
        amount: reqAmount,
        method: String(method).toUpperCase(),
        accountInfo: String(accountInfo).trim(),
        status: "PENDING",
      },
    });

    return NextResponse.json({ withdrawal, message: "Withdrawal request submitted for admin settlement." });
  } catch {
    return NextResponse.json({ error: "Failed to submit withdrawal request." }, { status: 500 });
  }
}
