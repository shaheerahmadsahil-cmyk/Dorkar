import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function GET() {
  try {
    await requirePermission("products");
    const [purchases, suppliers] = await Promise.all([
      prisma.purchase.findMany({
        include: {
          supplier: { select: { name: true, phone: true } },
          items: { include: { product: { select: { name: true, sku: true } } } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.supplier.findMany({ orderBy: { name: "asc" } }),
    ]);
    return NextResponse.json({ purchases, suppliers });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requirePermission("products");
    const body = await req.json();

    if (body.action === "create_supplier") {
      const supplier = await prisma.supplier.create({
        data: {
          name: body.name,
          phone: body.phone,
          email: body.email || null,
          address: body.address || null,
        },
      });
      return NextResponse.json({ supplier });
    }

    const items = body.items as { productId: string; quantity: number; unitCost: number }[];
    if (!body.supplierId || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Supplier and at least one product item required." }, { status: 400 });
    }

    const subtotal = items.reduce((s, i) => s + Number(i.quantity) * Number(i.unitCost), 0);
    const tax = Number(body.tax || 0);
    const discount = Number(body.discount || 0);
    const totalAmount = Math.max(0, subtotal + tax - discount);
    const paidAmount = Number(body.paidAmount ?? totalAmount);
    const dueAmount = Math.max(0, totalAmount - paidAmount);
    const paymentStatus = dueAmount === 0 ? "PAID" : paidAmount > 0 ? "PARTIAL" : "DUE";
    const invoiceNumber = `PUR-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;

    const purchase = await prisma.$transaction(async (tx) => {
      for (const item of items) {
        await tx.product.update({
          where: { id: item.productId },
          data: {
            stock: { increment: Number(item.quantity) },
            purchasePrice: Number(item.unitCost),
          },
        });
      }

      return tx.purchase.create({
        data: {
          invoiceNumber,
          supplierId: body.supplierId,
          subtotal,
          tax,
          discount,
          totalAmount,
          paidAmount,
          dueAmount,
          paymentStatus,
          items: {
            create: items.map((i) => ({
              productId: i.productId,
              quantity: Number(i.quantity),
              unitCost: Number(i.unitCost),
              totalCost: Number(i.quantity) * Number(i.unitCost),
            })),
          },
        },
        include: { supplier: true, items: { include: { product: true } } },
      });
    });

    await logAudit({
      userId: admin.id,
      action: "PURCHASE_CREATED",
      entity: "Purchase",
      entityId: purchase.id,
      details: { invoiceNumber, totalAmount },
    });

    return NextResponse.json({ purchase });
  } catch (err) {
    console.error("Purchase POST error:", err);
    return NextResponse.json({ error: "Failed to create purchase." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requirePermission("products");
    const { purchaseId, action } = await req.json();
    const purchase = await prisma.purchase.findUnique({
      where: { id: purchaseId },
      include: { items: true },
    });
    if (!purchase) return NextResponse.json({ error: "Purchase not found." }, { status: 404 });

    if (action === "return" && purchase.status !== "RETURNED") {
      await prisma.$transaction(async (tx) => {
        for (const item of purchase.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { decrement: item.quantity } },
          });
        }
        await tx.purchase.update({ where: { id: purchase.id }, data: { status: "RETURNED" } });
      });
      await logAudit({ userId: admin.id, action: "PURCHASE_RETURNED", entity: "Purchase", entityId: purchase.id });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update purchase." }, { status: 500 });
  }
}
