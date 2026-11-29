"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Tag, Trash2 } from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { formatBDT } from "@/lib/format";

export default function CartPage() {
  const { cartItems, cartSubtotal, updateCartQty, removeCartItem, selectedArea } = useStore();
  const [couponCode, setCouponCode] = useState("");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [appliedCode, setAppliedCode] = useState<string | null>(null);

  const deliveryCharge = cartSubtotal >= selectedArea.freeDeliveryMin || cartSubtotal === 0 ? 0 : selectedArea.deliveryCharge;
  const total = Math.max(0, cartSubtotal - discountAmount + deliveryCharge);

  const applyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponMsg(null);
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: couponCode, subtotal: cartSubtotal }),
    });
    const data = await res.json();
    if (!res.ok) {
      setDiscountAmount(0);
      setAppliedCode(null);
      setCouponMsg(data.error);
    } else {
      setDiscountAmount(data.discountAmount);
      setAppliedCode(data.code);
      setCouponMsg(`Coupon ${data.code} applied (-${formatBDT(data.discountAmount)})`);
    }
  };

  if (cartItems.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <ShoppingBag className="w-16 h-16 text-gray-300 mx-auto" />
        <h1 className="text-2xl font-black text-gray-900">Your Shopping Cart is Empty</h1>
        <p className="text-sm text-gray-500">Explore fresh groceries, fish, meat, dairy, and daily essentials on DORKAR.</p>
        <Link
          href="/products"
          className="inline-block bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-3 rounded-xl text-sm"
        >
          Browse Products →
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl font-black text-gray-900">Shopping Cart ({cartItems.length} items)</h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Items List */}
        <div className="lg:col-span-8 bg-white border border-gray-200 rounded-2xl divide-y divide-gray-100">
          {cartItems.map((item) => {
            const price = item.product.discountPrice ?? item.product.regularPrice;
            return (
              <div key={item.id} className="p-3.5 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <img
                    src={item.product.images[0]}
                    alt={item.product.name}
                    className="w-16 h-16 sm:w-20 sm:h-20 object-contain rounded-xl bg-gray-50 border border-gray-100 p-1.5 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <Link href={`/products/${item.product.slug}`} className="font-bold text-sm sm:text-base text-gray-900 hover:text-[#15803D] break-words">
                      {item.product.name}
                    </Link>
                    <div className="text-xs text-gray-500 mt-0.5">
                      {item.product.unit} • {formatBDT(price)} each
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-4 pt-1 sm:pt-0">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center border border-gray-200 rounded-lg">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, item.quantity - 1)}
                        className="p-2 text-gray-600 hover:text-[#15803D]"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-xs font-bold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, item.quantity + 1)}
                        className="p-2 text-gray-600 hover:text-[#15803D]"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCartItem(item.id)}
                      className="text-xs text-red-500 hover:underline flex items-center gap-1 py-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  </div>
                  <div className="text-right font-extrabold text-gray-900 shrink-0">{formatBDT(price * item.quantity)}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Summary */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4">
            <h2 className="font-bold text-lg text-gray-900">Order Summary</h2>

            <form onSubmit={applyCoupon} className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Coupon (e.g. DORKAR10)"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-xl text-xs uppercase"
                />
              </div>
              <button
                type="submit"
                className="bg-gray-900 hover:bg-gray-800 text-white text-xs font-bold px-4 py-2 rounded-xl"
              >
                Apply
              </button>
            </form>
            {couponMsg && (
              <p className={`text-xs font-medium ${appliedCode ? "text-emerald-700" : "text-red-600"}`}>{couponMsg}</p>
            )}

            <div className="space-y-2 text-sm border-t border-gray-100 pt-3">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span className="font-semibold text-gray-900">{formatBDT(cartSubtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount ({appliedCode})</span>
                  <span>-{formatBDT(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-gray-600">
                <span>Delivery ({selectedArea.area})</span>
                <span className="font-semibold text-gray-900">
                  {deliveryCharge === 0 ? "FREE" : formatBDT(deliveryCharge)}
                </span>
              </div>
              <div className="flex justify-between text-base font-black text-gray-900 border-t border-gray-100 pt-3">
                <span>Total Payable</span>
                <span className="text-emerald-700">{formatBDT(total)}</span>
              </div>
            </div>

            <Link
              href={`/checkout${appliedCode ? `?coupon=${encodeURIComponent(appliedCode)}` : ""}`}
              className="block w-full text-center bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 rounded-xl text-sm shadow-sm transition-colors"
            >
              Proceed to Checkout →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
