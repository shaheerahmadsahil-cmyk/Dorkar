import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatBDT } from "@/lib/format";
import { PrintInvoiceButton } from "@/components/PrintInvoiceButton";

export const dynamic = "force-dynamic";

export default async function OrderInvoicePage({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = await params;

  const order = await prisma.order.findUnique({
    where: { orderNumber },
    include: {
      items: true,
      courierShipments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  if (!order) notFound();

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="mb-4 flex justify-end print:hidden">
        <PrintInvoiceButton />
      </div>

      <div className="bg-white border border-gray-300 rounded-2xl p-8 space-y-6 shadow-sm print:border-0 print:shadow-none">
        <div className="flex justify-between items-start border-b border-gray-200 pb-6">
          <div>
            <div className="text-2xl font-black text-emerald-700">দরকার • DORKAR</div>
            <p className="text-xs text-gray-500 mt-1">Bangladesh&apos;s Premium Online Superstore</p>
            <p className="text-xs text-gray-500">House 18, Road 27, Dhanmondi, Dhaka 1209</p>
            <p className="text-xs text-gray-500">Hotline: +880 9612-345678 • support@dorkar.com.bd</p>
          </div>
          <div className="text-right">
            <div className="text-xl font-black text-gray-900">INVOICE</div>
            <div className="text-sm font-bold text-emerald-700 mt-1">{order.orderNumber}</div>
            <div className="text-xs text-gray-500">{new Date(order.createdAt).toLocaleString()}</div>
            <div className="text-xs font-bold mt-1">Status: {order.status.replace(/_/g, " ")}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 text-xs">
          <div className="space-y-1">
            <div className="font-bold text-gray-500 uppercase">Bill &amp; Ship To</div>
            <div className="font-bold text-sm text-gray-900">{order.customerName}</div>
            <div>{order.customerPhone}</div>
            {order.customerEmail && <div>{order.customerEmail}</div>}
            <div>{order.deliveryAddress}</div>
            <div>{order.area}, {order.city}, {order.district}</div>
            {order.deliveryInstructions && (
              <div className="text-gray-600 italic">Note: {order.deliveryInstructions}</div>
            )}
          </div>
          <div className="space-y-1 text-right">
            <div className="font-bold text-gray-500 uppercase">Payment &amp; Delivery</div>
            <div>Method: <strong>{order.paymentMethod}</strong></div>
            <div>Payment Status: <strong>{order.paymentStatus}</strong></div>
            <div>Delivery Slot: <strong>{order.deliverySlot}</strong></div>
            {order.courierShipments[0] && (
              <div>
                Courier: <strong>{order.courierShipments[0].provider}</strong> ({order.courierShipments[0].trackingNumber})
              </div>
            )}
          </div>
        </div>

        <table className="w-full text-xs border border-gray-200 rounded-xl overflow-hidden">
          <thead className="bg-gray-100 text-gray-700 uppercase">
            <tr>
              <th className="p-3 text-left">Item</th>
              <th className="p-3 text-left">SKU</th>
              <th className="p-3 text-right">Price</th>
              <th className="p-3 text-right">Qty</th>
              <th className="p-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {order.items.map((item) => (
              <tr key={item.id}>
                <td className="p-3 font-semibold text-gray-900">
                  {item.productName} {item.variantName ? `(${item.variantName})` : ""}
                </td>
                <td className="p-3 text-gray-500">{item.productSku}</td>
                <td className="p-3 text-right">{formatBDT(item.price)}</td>
                <td className="p-3 text-right">{item.quantity}</td>
                <td className="p-3 text-right font-bold">{formatBDT(item.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end">
          <div className="w-64 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-gray-600">Subtotal</span>
              <span>{formatBDT(order.subtotal)}</span>
            </div>
            {order.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount {order.couponCode ? `(${order.couponCode})` : ""}</span>
                <span>-{formatBDT(order.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-gray-600">Delivery Charge</span>
              <span>{order.deliveryCharge === 0 ? "FREE" : formatBDT(order.deliveryCharge)}</span>
            </div>
            <div className="flex justify-between text-base font-black text-gray-900 border-t border-gray-200 pt-2">
              <span>Total Payable</span>
              <span className="text-emerald-700">{formatBDT(order.totalAmount)}</span>
            </div>
          </div>
        </div>

        <div className="text-center text-[11px] text-gray-400 border-t border-gray-200 pt-4">
          Thank you for shopping with দরকার (DORKAR)!
        </div>
      </div>
    </div>
  );
}
