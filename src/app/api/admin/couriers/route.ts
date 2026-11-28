import { NextRequest, NextResponse } from "next/server";
import { CourierProvider, OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import {
  createCourierParcel,
  fetchCourierTrackingStatus,
  getCourierProvidersStatus,
} from "@/lib/couriers";

export async function GET() {
  try {
    await requirePermission("couriers");
    const shipments = await prisma.courierShipment.findMany({
      include: {
        order: {
          select: { orderNumber: true, customerName: true, customerPhone: true, area: true, district: true, totalAmount: true, status: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const providers = getCourierProvidersStatus();
    return NextResponse.json({ shipments, providers });
  } catch (err) {
    const code = err instanceof Error && err.message === "FORBIDDEN" ? 403 : 401;
    return NextResponse.json({ error: "Access denied" }, { status: code });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requirePermission("couriers");
    const { orderId, provider } = await req.json();

    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const codAmount = order.paymentMethod === "COD" && order.paymentStatus !== "PAID" ? order.totalAmount : 0;
    const result = await createCourierParcel({
      provider: provider as CourierProvider,
      orderNumber: order.orderNumber,
      recipientName: order.customerName,
      recipientPhone: order.customerPhone,
      recipientAddress: order.deliveryAddress,
      district: order.district,
      area: order.area,
      codAmount,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    const shipment = await prisma.$transaction(async (tx) => {
      const created = await tx.courierShipment.create({
        data: {
          orderId: order.id,
          provider: provider as CourierProvider,
          trackingNumber: result.trackingNumber,
          consignmentId: result.consignmentId,
          status: "DISPATCHED",
          deliveryFee: result.deliveryFee,
          codAmount,
          rawPayload: result.raw as object,
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.SHIPPED,
          statusHistory: {
            create: {
              status: OrderStatus.SHIPPED,
              note: `Dispatched via ${provider} (Tracking: ${result.trackingNumber})`,
              updatedBy: admin.email,
            },
          },
        },
      });

      if (order.userId) {
        await tx.notification.create({
          data: {
            userId: order.userId,
            title: `Order Shipped via ${provider}`,
            message: `Tracking #${result.trackingNumber} for order ${order.orderNumber}.`,
            type: "COURIER",
            link: `/track-order?orderNumber=${order.orderNumber}`,
          },
        });
      }

      return created;
    });

    return NextResponse.json({ shipment });
  } catch (err) {
    console.error("Courier create parcel error:", err);
    return NextResponse.json({ error: "Failed to create courier parcel." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requirePermission("couriers");
    const { shipmentId, action, codCollected, isReturn } = await req.json();

    const shipment = await prisma.courierShipment.findUnique({ where: { id: shipmentId } });
    if (!shipment) {
      return NextResponse.json({ error: "Shipment not found." }, { status: 404 });
    }

    if (action === "sync") {
      const synced = await fetchCourierTrackingStatus(shipment.provider, shipment.trackingNumber);
      if (!synced) {
        return NextResponse.json({ error: "Live sync unavailable for this provider." }, { status: 400 });
      }
      const updated = await prisma.courierShipment.update({
        where: { id: shipment.id },
        data: { status: synced.status, rawPayload: synced.raw as object },
      });
      return NextResponse.json({ shipment: updated });
    }

    const updated = await prisma.courierShipment.update({
      where: { id: shipment.id },
      data: {
        ...(codCollected !== undefined ? { codCollected: Boolean(codCollected) } : {}),
        ...(isReturn !== undefined ? { isReturn: Boolean(isReturn) } : {}),
      },
    });
    return NextResponse.json({ shipment: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update shipment." }, { status: 500 });
  }
}
