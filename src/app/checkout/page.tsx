"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, CreditCard, MapPin, ShieldCheck, Tag, Truck } from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { formatBDT } from "@/lib/format";

interface GatewayOption {
  method: "COD" | "BKASH" | "NAGAD" | "ROCKET" | "UPAY" | "CARD" | "SSLCOMMERZ";
  label: string;
  configured: boolean;
  description: string;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { user, cartItems, cartSubtotal, deliveryAreas, selectedArea, refreshCart, showToast } = useStore();

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [areaId, setAreaId] = useState(selectedArea.id);
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryInstructions, setDeliveryInstructions] = useState("");
  const [deliverySlot, setDeliverySlot] = useState("Morning (9:00 AM - 12:00 PM)");
  const [slots, setSlots] = useState<string[]>([
    "Morning (9:00 AM - 12:00 PM)",
    "Afternoon (12:00 PM - 4:00 PM)",
    "Evening (4:00 PM - 8:00 PM)",
  ]);

  const [paymentMethod, setPaymentMethod] = useState<GatewayOption["method"]>("COD");
  const [gateways, setGateways] = useState<GatewayOption[]>([]);

  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey] = useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `chk-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );

  useEffect(() => {
    if (user) {
      setCustomerName((v) => v || user.name);
      setCustomerPhone((v) => v || user.phone || "");
      setCustomerEmail((v) => v || user.email);
      fetch("/api/account/addresses")
        .then((r) => r.json())
        .then((d) => {
          const def = (d.addresses || []).find((a: { isDefault: boolean }) => a.isDefault) || d.addresses?.[0];
          if (def) {
            setDeliveryAddress((v) => v || def.streetAddress);
            const matchedArea = deliveryAreas.find((a) => a.area === def.area && a.district === def.district);
            if (matchedArea) setAreaId(matchedArea.id);
          }
        })
        .catch(() => {});
    }
  }, [user, deliveryAreas]);

  useEffect(() => {
    fetch("/api/delivery-areas")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.slots) && d.slots.length > 0) {
          setSlots(d.slots);
          setDeliverySlot(d.slots[0]);
        }
      })
      .catch(() => {});

    fetch("/api/payments/gateways")
      .then((r) => r.json())
      .then((d) => setGateways(d.gateways || []))
      .catch(() => {});
  }, []);

  const currentArea = deliveryAreas.find((a) => a.id === areaId) || selectedArea;

  // Group cart items by seller store for multi-vendor shipment display
  const sellerShipments = React.useMemo(() => {
    const map = new Map<
      string,
      { storeName: string; items: typeof cartItems; subtotal: number; deliveryCharge: number }
    >();
    for (const item of cartItems) {
      const store = item.product.store;
      const key = store?.id || "PLATFORM";
      const existing = map.get(key) || {
        storeName: store?.name || "DORKAR Superstore",
        items: [],
        subtotal: 0,
        deliveryCharge: 0,
      };
      const price = item.product.discountPrice ?? item.product.regularPrice;
      existing.items.push(item);
      existing.subtotal += price * item.quantity;
      map.set(key, existing);
    }
    return Array.from(map.values()).map((grp) => {
      const firstStore = grp.items[0]?.product.store;
      const baseFee = firstStore ? firstStore.shippingFee : currentArea.deliveryCharge;
      const freeMin = firstStore ? firstStore.freeShippingMin : currentArea.freeDeliveryMin;
      const fee = grp.subtotal >= freeMin || grp.subtotal === 0 ? 0 : baseFee;
      return { ...grp, deliveryCharge: fee };
    });
  }, [cartItems, currentArea]);

  const deliveryCharge = sellerShipments.reduce((s, sh) => s + sh.deliveryCharge, 0);
  const totalPayable = Math.max(0, Math.round(cartSubtotal - discountAmount + deliveryCharge));

  const handleApplyCoupon = async () => {
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: couponCode, subtotal: cartSubtotal }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error, "error");
      setDiscountAmount(0);
      setAppliedCoupon(null);
    } else {
      setDiscountAmount(data.discountAmount);
      setAppliedCoupon(data.code);
      showToast(`Coupon ${data.code} applied!`);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          district: currentArea.district,
          city: currentArea.city,
          area: currentArea.area,
          deliveryAddress,
          deliveryInstructions,
          deliverySlot,
          paymentMethod,
          couponCode: appliedCoupon || undefined,
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to place order.");
        return;
      }

      await refreshCart();
      if (data.redirectUrl) {
        window.location.href = data.redirectUrl;
      } else {
        showToast("Order placed successfully!");
        router.push(`/track-order?orderNumber=${encodeURIComponent(data.order.orderNumber)}&placed=1`);
      }
    } catch {
      setError("Network error while placing order.");
    } finally {
      setSubmitting(false);
    }
  };

  if (cartItems.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-black">Your cart is empty</h1>
        <Link href="/products" className="inline-block bg-emerald-600 text-white font-bold px-6 py-3 rounded-xl text-sm">
          Shop Now
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl font-black text-gray-900">Checkout</h1>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex items-center gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-6">
          {/* Customer & Delivery Details */}
          <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
            <h2 className="font-bold text-lg text-gray-900 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-emerald-700" /> Delivery Information
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Full Name *</label>
                <input
                  required
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Rahim Uddin"
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Phone Number *</label>
                <input
                  required
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="e.g. 01711223344"
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Email (optional)</label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">District &amp; Area *</label>
                <select
                  value={areaId}
                  onChange={(e) => setAreaId(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl bg-white"
                >
                  {deliveryAreas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.area}, {a.district} (Fee: ৳{a.deliveryCharge} • Free ≥ ৳{a.freeDeliveryMin})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Full Street Address *</label>
              <textarea
                required
                rows={2}
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="House, Road, Flat/Floor, Landmark"
                className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Delivery Time Slot *</label>
                <select
                  value={deliverySlot}
                  onChange={(e) => setDeliverySlot(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl bg-white"
                >
                  {slots.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Delivery Instructions (optional)</label>
                <input
                  type="text"
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                  placeholder="e.g. Call before arriving"
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl"
                />
              </div>
            </div>
          </div>

          {/* Payment Method */}
          <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
            <h2 className="font-bold text-lg text-gray-900 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-emerald-700" /> Payment Method
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {gateways.map((gw) => (
                <label
                  key={gw.method}
                  className={`border rounded-xl p-3.5 cursor-pointer flex items-start gap-3 transition-all ${
                    paymentMethod === gw.method
                      ? "border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === gw.method}
                    onChange={() => setPaymentMethod(gw.method)}
                    className="mt-1"
                  />
                  <div className="text-xs space-y-0.5">
                    <div className="font-bold text-gray-900 flex items-center gap-2">
                      <span>{gw.label}</span>
                      {!gw.configured && (
                        <span className="bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded text-[10px]">
                          Credentials Required
                        </span>
                      )}
                    </div>
                    <p className="text-gray-500">{gw.description}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Order Summary Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4 sticky top-28">
            <h2 className="font-bold text-lg text-gray-900">Order Summary</h2>

            <div className="max-h-64 overflow-y-auto space-y-3 text-xs">
              {sellerShipments.map((sh, idx) => (
                <div key={sh.storeName + idx} className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-1.5">
                  <div className="flex justify-between font-bold text-emerald-800 border-b border-gray-200 pb-1">
                    <span>Shipment {sellerShipments.length > 1 ? idx + 1 : ""}: {sh.storeName}</span>
                    <span>{sh.deliveryCharge === 0 ? "FREE" : formatBDT(sh.deliveryCharge)}</span>
                  </div>
                  {sh.items.map((item) => {
                    const price = item.product.discountPrice ?? item.product.regularPrice;
                    return (
                      <div key={item.id} className="flex justify-between gap-2">
                        <span className="text-gray-700 truncate">
                          {item.quantity}× {item.product.name}
                        </span>
                        <span className="font-bold text-gray-900 shrink-0">{formatBDT(price * item.quantity)}</span>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Coupon code"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  className="w-full pl-8 pr-2 py-2 border border-gray-200 rounded-xl text-xs uppercase"
                />
              </div>
              <button
                type="button"
                onClick={handleApplyCoupon}
                className="bg-gray-900 text-white text-xs font-bold px-3.5 py-2 rounded-xl"
              >
                Apply
              </button>
            </div>

            <div className="space-y-2 text-sm border-t border-gray-100 pt-3">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span>{formatBDT(cartSubtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Coupon ({appliedCoupon})</span>
                  <span>-{formatBDT(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-gray-600">
                <span className="flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5" /> Delivery ({currentArea.area})
                </span>
                <span>{deliveryCharge === 0 ? "FREE" : formatBDT(deliveryCharge)}</span>
              </div>
              <div className="flex justify-between text-base font-black text-gray-900 border-t border-gray-100 pt-3">
                <span>Total Payable</span>
                <span className="text-emerald-700">{formatBDT(totalPayable)}</span>
              </div>
            </div>

            {cartSubtotal < currentArea.minOrderAmount && (
              <div className="text-xs text-red-600 font-medium">
                Minimum order for {currentArea.area} is {formatBDT(currentArea.minOrderAmount)}.
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || cartSubtotal < currentArea.minOrderAmount}
              className="w-full bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white font-bold py-3.5 rounded-xl text-sm shadow transition-colors flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting ? "Placing Order..." : `Confirm Order (${formatBDT(totalPayable)})`}
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-gray-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Secure checkout • {currentArea.estimatedWindow}</span>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
