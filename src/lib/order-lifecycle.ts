import { OrderStatus, Prisma } from "@prisma/client";

export type OrderActor = "ADMIN" | "SELLER" | "CUSTOMER";

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: [OrderStatus.CONFIRMED, OrderStatus.PROCESSING, OrderStatus.CANCELLED],
  CONFIRMED: [OrderStatus.PROCESSING, OrderStatus.PACKED, OrderStatus.CANCELLED],
  PROCESSING: [OrderStatus.PACKED, OrderStatus.SHIPPED, OrderStatus.CANCELLED],
  PACKED: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
  SHIPPED: [OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED],
  OUT_FOR_DELIVERY: [OrderStatus.DELIVERED],
  DELIVERED: [OrderStatus.RETURNED, OrderStatus.REFUNDED],
  RETURNED: [OrderStatus.REFUNDED],
  CANCELLED: [OrderStatus.REFUNDED],
  REFUNDED: [],
};

const SELLER_ALLOWED_TARGETS = new Set<OrderStatus>([
  OrderStatus.CONFIRMED,
  OrderStatus.PROCESSING,
  OrderStatus.PACKED,
  OrderStatus.SHIPPED,
  OrderStatus.OUT_FOR_DELIVERY,
  OrderStatus.DELIVERED,
  OrderStatus.CANCELLED,
]);

export function canTransitionOrderStatus(
  from: OrderStatus,
  to: OrderStatus,
  actor: OrderActor
): { ok: boolean; error?: string } {
  if (from === to) {
    return { ok: true };
  }

  const allowed = ALLOWED_ORDER_TRANSITIONS[from] || [];
  if (!allowed.includes(to)) {
    return {
      ok: false,
      error: `Invalid status transition from ${from} to ${to}.`,
    };
  }

  if (actor === "SELLER" && !SELLER_ALLOWED_TARGETS.has(to)) {
    return {
      ok: false,
      error: `Sellers are not permitted to set order status to ${to}.`,
    };
  }

  if (actor === "CUSTOMER") {
    if (to !== OrderStatus.CANCELLED || (from !== OrderStatus.PENDING && from !== OrderStatus.CONFIRMED)) {
      return {
        ok: false,
        error: "Customers can only cancel orders that are Pending or Confirmed.",
      };
    }
  }

  return { ok: true };
}

/**
 * Atomically restores product stock for an order at most once.
 * Uses conditional updateMany on stockDeducted=true & stockRestored=false
 * to prevent duplicate stock restoration under concurrent requests.
 */
export async function restoreOrderStockTx(
  tx: Prisma.TransactionClient,
  orderId: string
): Promise<boolean> {
  const claimed = await tx.order.updateMany({
    where: {
      id: orderId,
      stockDeducted: true,
      stockRestored: false,
    },
    data: {
      stockRestored: true,
    },
  });

  if (claimed.count === 0) {
    return false;
  }

  const items = await tx.orderItem.findMany({
    where: { orderId },
    select: { productId: true, quantity: true },
  });

  for (const item of items) {
    await tx.product.update({
      where: { id: item.productId },
      data: {
        stock: { increment: item.quantity },
        soldCount: { decrement: item.quantity },
      },
    });
  }

  return true;
}
