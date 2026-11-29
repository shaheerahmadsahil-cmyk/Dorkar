"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart, Minus, Plus, Scale, ShoppingCart, Star, Zap } from "lucide-react";
import { useStore } from "./StoreProvider";
import { formatBDT } from "@/lib/format";

export interface ProductCardData {
  id: string;
  name: string;
  nameBn?: string | null;
  slug: string;
  regularPrice: number;
  discountPrice?: number | null;
  discountPercent: number;
  stock: number;
  unit: string;
  images: string[];
  rating: number;
  reviewCount: number;
  badges: string[];
  brand?: { name: string; slug: string } | null;
  category?: { name: string; slug: string } | null;
  store?: { id?: string; name: string; slug: string; isVerified?: boolean } | null;
}

export function ProductCard({ product }: { product: ProductCardData }) {
  const router = useRouter();
  const { addToCart, toggleWishlist, wishlistIds, toggleCompare, compareList } = useStore();
  const [qty, setQty] = useState(1);
  const [adding, setAdding] = useState(false);

  const isWishlisted = wishlistIds.includes(product.id);
  const isCompared = compareList.some((c) => c.id === product.id);
  const effectivePrice = product.discountPrice ?? product.regularPrice;
  const isOutOfStock = product.stock <= 0;

  const handleAdd = async (buyNow = false) => {
    if (isOutOfStock || adding) return;
    setAdding(true);
    const ok = await addToCart(product.id, qty, !buyNow);
    setAdding(false);
    if (ok && buyNow) {
      router.push("/checkout");
    }
  };

  return (
    <div className="group bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden shadow-xs hover:shadow-lg hover:-translate-y-0.5 hover:border-[#15803D]/50 transition-all duration-200 flex flex-col">
      {/* Image + Badges */}
      <div className="relative bg-white aspect-square overflow-hidden p-3.5 sm:p-4 border-b border-[#E5E7EB]/70">
        <Link href={`/products/${product.slug}`} className="block w-full h-full">
          <img
            src={product.images[0] || "/images/products/aci-pure-miniket-rice-5kg.svg"}
            alt={product.name}
            loading="lazy"
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
          />
        </Link>

        {/* Discount & Status Badges */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1">
          {product.discountPercent > 0 && (
            <span className="bg-[#FF9900] text-[#131921] text-[11px] font-black px-2 py-0.5 rounded-full shadow-sm">
              -{product.discountPercent}%
            </span>
          )}
          {isOutOfStock ? (
            <span className="bg-[#212326] text-white text-[11px] font-semibold px-2 py-0.5 rounded-full">
              Out of Stock
            </span>
          ) : (
            product.badges?.slice(0, 1).map((badge) => (
              <span
                key={badge}
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shadow-sm ${
                  badge === "New"
                    ? "bg-[#232F3E] text-white"
                    : badge === "Best Seller"
                    ? "bg-[#004C3F] text-white"
                    : "bg-[#FF9900] text-[#131921]"
                }`}
              >
                {badge}
              </span>
            ))
          )}
        </div>

        {/* Wishlist & Compare buttons */}
        <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5">
          <button
            onClick={() => toggleWishlist(product.id)}
            aria-label="Toggle wishlist"
            className={`w-8 h-8 rounded-full flex items-center justify-center border shadow-sm transition-colors ${
              isWishlisted
                ? "bg-red-50 border-red-200 text-red-500"
                : "bg-white/90 border-gray-200 text-gray-500 hover:text-red-500"
            }`}
          >
            <Heart className={`w-4 h-4 ${isWishlisted ? "fill-red-500" : ""}`} />
          </button>
          <button
            onClick={() => toggleCompare(product)}
            aria-label="Compare product"
            className={`w-8 h-8 rounded-full flex items-center justify-center border shadow-sm transition-colors ${
              isCompared
                ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                : "bg-white/90 border-gray-200 text-gray-500 hover:text-emerald-700"
            }`}
          >
            <Scale className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Info */}
      <div className="p-2.5 sm:p-3.5 flex flex-col flex-1">
        <div className="flex items-center justify-between text-[11px] text-gray-500 mb-1">
          <span className="truncate font-medium text-[#15803D]">{product.brand?.name || "DORKAR"}</span>
          <span className="bg-gray-100 px-1.5 py-0.5 rounded text-gray-600 shrink-0 text-[10px] sm:text-[11px]">{product.unit}</span>
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="font-semibold text-sm text-gray-900 hover:text-emerald-700 line-clamp-2 min-h-[2.5rem] leading-snug"
        >
          {product.name}
        </Link>

        {product.store && (
          <Link
            href={`/store/${product.store.slug}`}
            className="mt-1 text-[11px] text-gray-500 hover:text-emerald-700 truncate flex items-center gap-1"
          >
            <span>Sold by</span>
            <span className="font-semibold text-emerald-700 truncate">{product.store.name}</span>
          </Link>
        )}

        {/* Rating */}
        <div className="flex items-center gap-1 mt-1.5 text-xs text-gray-600">
          {product.reviewCount > 0 ? (
            <>
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span className="font-semibold text-gray-800">{product.rating.toFixed(1)}</span>
              <span className="text-gray-400">({product.reviewCount})</span>
            </>
          ) : product.rating > 0 ? (
            <>
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span className="font-semibold text-gray-800">{product.rating.toFixed(1)}</span>
              <span className="text-[10px] text-gray-400">(Admin rated)</span>
            </>
          ) : (
            <span className="text-[11px] text-gray-400">No reviews yet</span>
          )}
          <span className="ml-auto text-[11px] font-medium text-emerald-600">
            {isOutOfStock ? "Out of stock" : `${product.stock} in stock`}
          </span>
        </div>

        {/* Price */}
        <div className="mt-2 flex items-baseline gap-1.5 flex-wrap">
          <span className="text-base sm:text-lg font-extrabold text-[#171717]">{formatBDT(effectivePrice)}</span>
          {product.discountPrice && product.discountPrice < product.regularPrice && (
            <span className="text-[11px] sm:text-xs text-gray-400 line-through">{formatBDT(product.regularPrice)}</span>
          )}
        </div>

        {/* Quantity + Actions */}
        <div className="mt-auto pt-3 space-y-2">
          {!isOutOfStock && (
            <div className="flex items-center justify-between border border-gray-200 rounded-lg px-2 py-1 bg-gray-50">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="p-1 text-gray-600 hover:text-emerald-700"
                aria-label="Decrease quantity"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-bold text-gray-800">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
                className="p-1 text-gray-600 hover:text-emerald-700"
                aria-label="Increase quantity"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1 sm:gap-1.5">
            <button
              type="button"
              disabled={isOutOfStock || adding}
              onClick={() => handleAdd(false)}
              className="flex items-center justify-center gap-1 bg-[#15803D] hover:bg-[#166534] disabled:bg-slate-300 text-white text-[11px] sm:text-xs font-bold min-h-[40px] py-2 px-1.5 sm:px-2 rounded-xl transition-colors shadow-xs"
            >
              <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
              <span>Add</span>
            </button>
            <button
              type="button"
              disabled={isOutOfStock || adding}
              onClick={() => handleAdd(true)}
              className="flex items-center justify-center gap-1 bg-[#FF9900] hover:bg-[#e68a00] disabled:bg-slate-300 text-[#131921] text-xs font-black py-2.5 px-2 rounded-xl transition-colors shadow-sm"
            >
              <Zap className="w-3.5 h-3.5" />
              Buy Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
