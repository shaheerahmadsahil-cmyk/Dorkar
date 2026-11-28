import { NextRequest, NextResponse } from "next/server";
import Papa from "papaparse";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    const type = req.nextUrl.searchParams.get("type") || "orders";

    if (type === "products") {
      const products = await prisma.product.findMany({
        include: { category: { select: { name: true } }, brand: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      });
      const csv = Papa.unparse(
        products.map((p) => ({
          SKU: p.sku,
          Name: p.name,
          Category: p.category.name,
          Brand: p.brand?.name || "",
          RegularPrice: p.regularPrice,
          DiscountPrice: p.discountPrice ?? "",
          Stock: p.stock,
          SoldCount: p.soldCount,
          Unit: p.unit,
          Active: p.isActive,
        }))
      );
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="dorkar-products-${Date.now()}.csv"`,
        },
      });
    }

    const orders = await prisma.order.findMany({ orderBy: { createdAt: "desc" } });
    const csv = Papa.unparse(
      orders.map((o) => ({
        OrderNumber: o.orderNumber,
        CustomerName: o.customerName,
        Phone: o.customerPhone,
        District: o.district,
        Area: o.area,
        PaymentMethod: o.paymentMethod,
        PaymentStatus: o.paymentStatus,
        Subtotal: o.subtotal,
        Discount: o.discountAmount,
        DeliveryCharge: o.deliveryCharge,
        TotalAmount: o.totalAmount,
        Status: o.status,
        Date: o.createdAt.toISOString(),
      }))
    );
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="dorkar-orders-${Date.now()}.csv"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
