"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, FileText, Package, Search, Truck } from "lucide-react";
import { formatBDT } from "@/lib/format";

const ORDER_STEPS = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

interface OrderDetails {
  orderNumber: string;
  customerName?: string;
  customerPhone?: string;
  district?: string;
  area?: string;
  deliveryAddress?: string;
  deliverySlot: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotal?: number;
  discountAmount?: number;
  deliveryCharge?: number;
  totalAmount?: number;
  status: string;
  createdAt: string;
  items?: { id: string; productName: string; quantity: number; price: number; total: number }[];
  statusHistory: { id: string; status: string; note: string | null; createdAt: string }[];
  masterCheckout?: {
    checkoutNumber: string;
    totalAmount: number;
    paymentStatus: string;
    orders: {
      id: string;
      orderNumber: string;
      status: string;
      totalAmount: number;
      store?: { name: string; slug: string } | null;
    }[];
  } | null;
}

function TrackOrderInner() {
  const searchParams = useSearchParams();
  const initialOrder = searchParams.get("orderNumber") || "";
  const placed = searchParams.get("placed") === "1";

  const [orderNumber, setOrderNumber] = useState(initialOrder);
  const [phone, setPhone] = useState("");
  const [order, setOrder] = useState<OrderDetails | null>(null);
  const [limitedView, setLimitedView] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchOrder = async (num: string, phoneVal = phone) => {
    if (!num.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ orderNumber: num.trim() });
      if (phoneVal.trim()) qs.set("phone", phoneVal.trim());
      const res = await fetch(`/api/orders?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setOrder(null);
        setLimitedView(false);
        setError(data.error || "Order not found.");
      } else {
        setOrder(data.order);
        setLimitedView(Boolean(data.limitedView));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrder) fetchOrder(initialOrder);
  }, [initialOrder]);

  const currentIdx = order ? ORDER_STEPS.indexOf(order.status) : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      {placed && order && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex items-center gap-3 text-emerald-900">
          <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0" />
          <div>
            <div className="font-black text-base">Order Confirmed! ({order.orderNumber})</div>
            <p className="text-xs text-emerald-700">
              Thank you for shopping with দরকার (DORKAR). You can track your delivery status below anytime.
            </p>
          </div>
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
        <h1 className="text-2xl font-black text-gray-900 flex items-center gap-2">
          <Package className="w-6 h-6 text-emerald-700" /> Track Your Order
        </h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchOrder(orderNumber, phone);
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="Order Number (e.g. DRK-20261128-1001)"
            className="flex-1 px-4 py-2.5 border border-gray-200 rounded-xl text-sm"
          />
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone (optional for full details)"
            className="sm:w-56 px-4 py-2.5 border border-gray-200 rounded-xl text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2.5 rounded-xl text-sm flex items-center justify-center gap-1.5"
          >
            <Search className="w-4 h-4" /> Track
          </button>
        </form>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>

      {order && (
        <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-4">
            <div>
              <div className="text-xs text-gray-500">Order Number</div>
              <div className="text-xl font-black text-gray-900">{order.orderNumber}</div>
            </div>
            <div className="text-right space-y-1">
              <span className="inline-block bg-emerald-100 text-emerald-800 font-bold text-xs px-3 py-1 rounded-full">
                {order.status.replace(/_/g, " ")}
              </span>
              <div className="text-xs text-gray-500">
                Payment: {order.paymentMethod} ({order.paymentStatus})
              </div>
              <Link
                href={`/orders/${order.orderNumber}/invoice`}
                className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline"
              >
                <FileText className="w-3.5 h-3.5" /> Printable Invoice
              </Link>
            </div>
          </div>

          {/* Progress Stepper */}
          {order.status !== "CANCELLED" && order.status !== "RETURNED" && (
            <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
              {ORDER_STEPS.map((step, i) => {
                const done = i <= currentIdx;
                return (
                  <div
                    key={step}
                    className={`p-2 rounded-xl border text-center text-[11px] font-bold ${
                      done ? "bg-emerald-600 text-white border-emerald-600" : "bg-gray-50 text-gray-400 border-gray-200"
                    }`}
                  >
                    {step.replace(/_/g, " ")}
                  </div>
                );
              })}
            </div>
          )}

          {limitedView && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800">
              Showing public order status summary. Sign in or enter the order&apos;s phone number above to view full delivery &amp; item details.
            </div>
          )}

          {/* Delivery & Items */}
          {!limitedView && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
              <div className="bg-gray-50 rounded-xl p-4 space-y-1.5">
                <div className="font-bold text-gray-900 flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-emerald-700" /> Delivery Details
                </div>
                <div>{order.customerName} ({order.customerPhone})</div>
                <div className="text-gray-600">{order.deliveryAddress}, {order.area}, {order.district}</div>
                <div className="text-xs text-emerald-700 font-semibold">Slot: {order.deliverySlot}</div>
              </div>

              <div className="bg-gray-50 rounded-xl p-4 space-y-1.5">
                <div className="font-bold text-gray-900">Order Total</div>
                <div className="flex justify-between text-xs text-gray-600">
                  <span>Subtotal</span>
                  <span>{formatBDT(order.subtotal || 0)}</span>
                </div>
                {(order.discountAmount || 0) > 0 && (
                  <div className="flex justify-between text-xs text-emerald-700">
                    <span>Discount</span>
                    <span>-{formatBDT(order.discountAmount || 0)}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs text-gray-600">
                  <span>Delivery Charge</span>
                  <span>{order.deliveryCharge === 0 ? "FREE" : formatBDT(order.deliveryCharge || 0)}</span>
                </div>
                <div className="flex justify-between font-black text-gray-900 border-t pt-1.5">
                  <span>Total</span>
                  <span className="text-emerald-700">{formatBDT(order.totalAmount || 0)}</span>
                </div>
              </div>
            </div>
          )}

          {order.masterCheckout && order.masterCheckout.orders.length > 1 && (
            <div>
              <h3 className="font-bold text-sm text-gray-900 mb-2">
                Seller-wise Order Breakdown (Master Checkout: {order.masterCheckout.checkoutNumber})
              </h3>
              <div className="border border-gray-200 rounded-xl divide-y divide-gray-100 text-xs">
                {order.masterCheckout.orders.map((sub) => (
                  <div key={sub.id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-gray-900">{sub.store?.name || "DORKAR Official"}</span>
                      <span className="text-gray-500 ml-2">({sub.orderNumber})</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="bg-gray-100 text-gray-700 font-bold px-2 py-0.5 rounded-full">
                        {sub.status.replace(/_/g, " ")}
                      </span>
                      <span className="font-bold text-emerald-700">{formatBDT(sub.totalAmount)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {order.items && order.items.length > 0 && (
            <div>
              <h3 className="font-bold text-sm text-gray-900 mb-2">Items</h3>
              <div className="border border-gray-200 rounded-xl divide-y divide-gray-100 text-sm">
                {order.items.map((item) => (
                  <div key={item.id} className="px-4 py-2.5 flex justify-between">
                    <span>{item.quantity}× {item.productName}</span>
                    <span className="font-bold">{formatBDT(item.total)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <h3 className="font-bold text-sm text-gray-900 mb-2">Status Timeline</h3>
            <div className="space-y-2 text-xs">
              {order.statusHistory.map((h) => (
                <div key={h.id} className="flex items-center justify-between bg-gray-50 px-3 py-2 rounded-lg">
                  <div>
                    <span className="font-bold text-emerald-800">{h.status.replace(/_/g, " ")}</span>
                    {h.note && <span className="text-gray-600 ml-2">— {h.note}</span>}
                  </div>
                  <span className="text-gray-400">{new Date(h.createdAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense fallback={<div className="max-w-4xl mx-auto px-4 py-10">Loading tracker...</div>}>
      <TrackOrderInner />
    </Suspense>
  );
}
