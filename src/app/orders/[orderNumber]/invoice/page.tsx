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
    <div className="invoice-print-container max-w-3xl mx-auto px-3 sm:px-4 pt-4 pb-24 sm:py-8">
      <div className="mb-4 flex justify-end print:hidden no-print">
        <PrintInvoiceButton />
      </div>

      <div className="invoice-card bg-white border border-gray-300 rounded-2xl p-4 sm:p-8 space-y-5 sm:space-y-6 shadow-sm">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4 border-b border-gray-200 pb-5 sm:pb-6">
          <div className="min-w-0">
            <div className="text-xl sm:text-2xl font-black text-emerald-700">দরকার • DORKAR</div>
            <p className="text-xs text-gray-500 mt-1">Bangladesh&apos;s Premium Online Superstore</p>
            <p className="text-xs text-gray-500">House 18, Road 27, Dhanmondi, Dhaka 1209</p>
            <p className="text-xs text-gray-500 break-words">Hotline: +880 9612-345678 • support@dorkar.com.bd</p>
          </div>
          <div className="sm:text-right border-t sm:border-t-0 pt-3 sm:pt-0 border-gray-100 shrink-0">
            <div className="text-lg sm:text-xl font-black text-gray-900">INVOICE</div>
            <div className="text-sm font-bold text-emerald-700 mt-0.5 break-all">{order.orderNumber}</div>
            <div className="text-xs text-gray-500 mt-0.5">{new Date(order.createdAt).toLocaleString()}</div>
            <div className="text-xs font-bold mt-1 text-gray-800">Status: {order.status.replace(/_/g, " ")}</div>
          </div>
        </div>

        {/* Billing & Payment */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 text-xs">
          <div className="space-y-1 min-w-0 bg-gray-50 sm:bg-transparent p-3 sm:p-0 rounded-xl print:bg-transparent print:p-0">
            <div className="font-bold text-gray-500 uppercase">Bill &amp; Ship To</div>
            <div className="font-bold text-sm text-gray-900 break-words">{order.customerName}</div>
            <div className="text-gray-700">{order.customerPhone}</div>
            {order.customerEmail && <div className="text-gray-700 break-all">{order.customerEmail}</div>}
            <div className="text-gray-700 break-words">{order.deliveryAddress}</div>
            <div className="text-gray-700 break-words">{order.area}, {order.city}, {order.district}</div>
            {order.deliveryInstructions && (
              <div className="text-gray-600 italic break-words">Note: {order.deliveryInstructions}</div>
            )}
          </div>
          <div className="space-y-1 sm:text-right min-w-0 bg-gray-50 sm:bg-transparent p-3 sm:p-0 rounded-xl print:bg-transparent print:p-0">
            <div className="font-bold text-gray-500 uppercase">Payment &amp; Delivery</div>
            <div>Method: <strong>{order.paymentMethod}</strong></div>
            <div>Payment Status: <strong>{order.paymentStatus}</strong></div>
            <div>Delivery Slot: <strong>{order.deliverySlot}</strong></div>
            {order.courierShipments[0] && (
              <div className="break-words">
                Courier: <strong>{order.courierShipments[0].provider}</strong> ({order.courierShipments[0].trackingNumber})
              </div>
            )}
          </div>
        </div>

        {/* Desktop & Print Table */}
        <div className="hidden sm:block print:block">
          <table className="invoice-table w-full text-xs border border-gray-200 rounded-xl overflow-hidden border-collapse">
            <thead className="bg-gray-100 text-gray-700 uppercase">
              <tr>
                <th className="p-3 text-left border-b border-gray-200">Item</th>
                <th className="p-3 text-left border-b border-gray-200">SKU</th>
                <th className="p-3 text-right border-b border-gray-200">Price</th>
                <th className="p-3 text-right border-b border-gray-200">Qty</th>
                <th className="p-3 text-right border-b border-gray-200">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="p-3 font-semibold text-gray-900 break-words">
                    {item.productName} {item.variantName ? `(${item.variantName})` : ""}
                  </td>
                  <td className="p-3 text-gray-500 whitespace-nowrap">{item.productSku}</td>
                  <td className="p-3 text-right whitespace-nowrap">{formatBDT(item.price)}</td>
                  <td className="p-3 text-right whitespace-nowrap">{item.quantity}</td>
                  <td className="p-3 text-right font-bold whitespace-nowrap">{formatBDT(item.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Card List (hidden on sm+ and print) */}
        <div className="sm:hidden print:hidden space-y-2.5">
          <div className="text-[11px] font-bold text-gray-500 uppercase">Order Items ({order.items.length})</div>
          {order.items.map((item) => (
            <div key={item.id} className="border border-gray-200 rounded-xl p-3 space-y-1.5 text-xs bg-white">
              <div className="font-bold text-gray-900 break-words leading-snug">
                {item.productName} {item.variantName ? `(${item.variantName})` : ""}
              </div>
              <div className="text-[11px] text-gray-500">SKU: {item.productSku}</div>
              <div className="flex items-center justify-between pt-1 border-t border-gray-100">
                <span className="text-gray-600">
                  {formatBDT(item.price)} × {item.quantity}
                </span>
                <span className="font-black text-gray-900">{formatBDT(item.total)}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Totals */}
        <div className="invoice-avoid-break flex justify-end">
          <div className="w-full sm:w-64 space-y-1.5 text-xs bg-gray-50 sm:bg-transparent p-3 sm:p-0 rounded-xl print:bg-transparent print:p-0 print:w-64">
            <div className="flex justify-between">
              <span className="text-gray-600">Subtotal</span>
              <span className="font-medium">{formatBDT(order.subtotal)}</span>
            </div>
            {order.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount {order.couponCode ? `(${order.couponCode})` : ""}</span>
                <span>-{formatBDT(order.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-gray-600">Delivery Charge</span>
              <span className="font-medium">{order.deliveryCharge === 0 ? "FREE" : formatBDT(order.deliveryCharge)}</span>
            </div>
            <div className="flex justify-between text-base font-black text-gray-900 border-t border-gray-200 pt-2">
              <span>Total Payable</span>
              <span className="text-emerald-700">{formatBDT(order.totalAmount)}</span>
            </div>
          </div>
        </div>

        <div className="invoice-avoid-break text-center text-[11px] text-gray-400 border-t border-gray-200 pt-4">
          Thank you for shopping with দরকার (DORKAR)!
        </div>
      </div>
    </div>
  );
}
