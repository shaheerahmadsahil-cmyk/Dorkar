"use client";

import React from "react";
import Link from "next/link";
import { Scale, ShoppingCart, Star, Trash2 } from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { formatBDT } from "@/lib/format";

export default function ComparePage() {
  const { compareList, toggleCompare, clearCompare, addToCart } = useStore();

  if (compareList.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <Scale className="w-14 h-14 text-gray-300 mx-auto" />
        <h1 className="text-2xl font-black text-gray-900">No Products to Compare</h1>
        <p className="text-sm text-gray-500">Click the Compare icon on any product card to compare prices, specs, and ratings side-by-side.</p>
        <Link href="/products" className="inline-block bg-emerald-600 text-white font-bold px-6 py-3 rounded-xl text-sm">
          Browse Products →
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black text-gray-900 flex items-center gap-2">
          <Scale className="w-6 h-6 text-emerald-700" /> Product Comparison ({compareList.length})
        </h1>
        <button type="button" onClick={clearCompare} className="text-xs font-bold text-red-600 hover:underline">
          Clear All
        </button>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50">
              <th className="p-4 w-44 text-xs font-bold text-gray-500 uppercase">Feature</th>
              {compareList.map((p) => (
                <th key={p.id} className="p-4 min-w-[200px] align-top">
                  <div className="flex justify-end">
                    <button type="button" onClick={() => toggleCompare(p)} className="text-gray-400 hover:text-red-500">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <Link href={`/products/${p.slug}`} className="block space-y-2 text-center">
                    <img src={p.images[0]} alt={p.name} className="w-24 h-24 object-contain mx-auto" />
                    <div className="font-bold text-gray-900 hover:text-emerald-700">{p.name}</div>
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 text-xs">
            <tr>
              <td className="p-4 font-bold text-gray-600">Price</td>
              {compareList.map((p) => (
                <td key={p.id} className="p-4 text-center font-black text-base text-emerald-700">
                  {formatBDT(p.discountPrice ?? p.regularPrice)}
                  {p.discountPrice && (
                    <span className="ml-1.5 text-xs text-gray-400 line-through font-normal">
                      {formatBDT(p.regularPrice)}
                    </span>
                  )}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-bold text-gray-600">Brand</td>
              {compareList.map((p) => (
                <td key={p.id} className="p-4 text-center">{p.brand?.name || "DORKAR"}</td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-bold text-gray-600">Pack / Unit</td>
              {compareList.map((p) => (
                <td key={p.id} className="p-4 text-center">{p.unit}</td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-bold text-gray-600">Rating</td>
              {compareList.map((p) => (
                <td key={p.id} className="p-4 text-center">
                  <span className="inline-flex items-center gap-1 font-bold">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {p.rating.toFixed(1)} ({p.reviewCount})
                  </span>
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-bold text-gray-600">Availability</td>
              {compareList.map((p) => (
                <td key={p.id} className="p-4 text-center font-semibold">
                  {p.stock > 0 ? <span className="text-emerald-700">{p.stock} in stock</span> : <span className="text-red-600">Out of stock</span>}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-bold text-gray-600">Action</td>
              {compareList.map((p) => (
                <td key={p.id} className="p-4 text-center">
                  <button
                    type="button"
                    disabled={p.stock <= 0}
                    onClick={() => addToCart(p.id, 1, true)}
                    className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white font-bold px-4 py-2 rounded-xl"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" /> Add to Cart
                  </button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
