"use client";

import React from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useStore } from "./StoreProvider";
import { formatBDT } from "@/lib/format";

export function CartDrawer() {
  const { cartItems, cartSubtotal, isCartOpen, setIsCartOpen, updateCartQty, removeCartItem, selectedArea } = useStore();

  if (!isCartOpen) return null;

  const freeMin = selectedArea.freeDeliveryMin;
  const remainingForFree = Math.max(0, freeMin - cartSubtotal);
  const progress = Math.min(100, Math.round((cartSubtotal / freeMin) * 100));

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
      <div className="bg-white w-full max-w-md h-full flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-emerald-700" />
            <h2 className="font-bold text-lg text-gray-900">Your Cart</h2>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Delivery Progress */}
        <div className="px-5 py-3 bg-emerald-50 border-b border-emerald-100">
          <div className="text-xs font-medium text-emerald-900 mb-1.5">
            {remainingForFree === 0
              ? `🎉 You unlocked FREE delivery in ${selectedArea.area}!`
              : `Add ${formatBDT(remainingForFree)} more for FREE delivery in ${selectedArea.area}`}
          </div>
          <div className="w-full h-2 bg-emerald-200 rounded-full overflow-hidden">
            <div className="h-full bg-emerald-600 transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {cartItems.length === 0 ? (
            <div className="text-center py-16 space-y-3">
              <ShoppingBag className="w-12 h-12 text-gray-300 mx-auto" />
              <p className="text-gray-500 text-sm">Your DORKAR cart is empty.</p>
              <Link
                href="/products"
                onClick={() => setIsCartOpen(false)}
                className="inline-block bg-emerald-600 text-white text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-emerald-700"
              >
                Start Shopping
              </Link>
            </div>
          ) : (
            cartItems.map((item) => {
              const price = item.product.discountPrice ?? item.product.regularPrice;
              return (
                <div key={item.id} className="flex gap-3 border-b border-gray-100 pb-4">
                  <img
                    src={item.product.images[0]}
                    alt={item.product.name}
                    className="w-16 h-16 object-contain rounded-xl bg-gray-50 border border-gray-100 p-1 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <Link
                      href={`/products/${item.product.slug}`}
                      onClick={() => setIsCartOpen(false)}
                      className="text-sm font-semibold text-gray-900 hover:text-emerald-700 line-clamp-1"
                    >
                      {item.product.name}
                    </Link>
                    <div className="text-xs text-gray-500">{item.product.unit}</div>
                    <div className="mt-1.5 flex items-center justify-between">
                      <div className="flex items-center border border-gray-200 rounded-lg">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.id, item.quantity - 1)}
                          className="p-1.5 text-gray-600 hover:text-emerald-700"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-2.5 text-xs font-bold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.id, item.quantity + 1)}
                          className="p-1.5 text-gray-600 hover:text-emerald-700"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="text-sm font-bold text-gray-900">{formatBDT(price * item.quantity)}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeCartItem(item.id)}
                    className="text-gray-400 hover:text-red-500 self-start p-1"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        {cartItems.length > 0 && (
          <div className="p-5 border-t border-gray-200 bg-gray-50 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600">Subtotal</span>
              <span className="text-lg font-extrabold text-gray-900">{formatBDT(cartSubtotal)}</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href="/cart"
                onClick={() => setIsCartOpen(false)}
                className="text-center border border-emerald-600 text-emerald-700 font-semibold py-2.5 rounded-xl text-sm hover:bg-emerald-50"
              >
                View Cart
              </Link>
              <Link
                href="/checkout"
                onClick={() => setIsCartOpen(false)}
                className="text-center bg-orange-500 hover:bg-orange-600 text-white font-semibold py-2.5 rounded-xl text-sm shadow-sm"
              >
                Checkout →
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
