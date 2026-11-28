"use client";

import React, { useState } from "react";
import { CheckCircle2, MapPin, MessageCircle, ShieldCheck, Star } from "lucide-react";
import { ProductCard, ProductCardData } from "./ProductCard";
import { ChatWidget } from "./ChatWidget";
import { useStore } from "./StoreProvider";

interface StoreData {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  address: string;
  district: string;
  area: string;
  phone: string;
  businessCategory: string;
  policies: string | null;
  socialLinks: Record<string, string>;
  isVerified: boolean;
  codEnabled: boolean;
  shippingFee: number;
  freeShippingMin: number;
  rating: number;
  reviewCount: number;
  owner: { id: string; name: string; lastActiveAt: string };
  products: ProductCardData[];
  storeReviews: { id: string; rating: number; comment: string; createdAt: string; user: { name: string } }[];
}

export function StorefrontClient({ store }: { store: StoreData }) {
  const { user, showToast } = useStore();
  const [chatOpen, setChatOpen] = useState(false);
  const [selectedCat, setSelectedCat] = useState("ALL");
  const [reviews, setReviews] = useState(store.storeReviews);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const isOnline = Date.now() - new Date(store.owner.lastActiveAt).getTime() < 5 * 60 * 1000;
  const categories = Array.from(
    new Set(store.products.map((p) => p.category?.name).filter(Boolean) as string[])
  );
  const visibleProducts =
    selectedCat === "ALL" ? store.products : store.products.filter((p) => p.category?.name === selectedCat);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast("Please sign in to review this store", "error");
      return;
    }
    const res = await fetch(`/api/stores/${store.slug}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating, comment }),
    });
    const data = await res.json();
    if (!res.ok) showToast(data.error, "error");
    else {
      setReviews((prev) => [data.review, ...prev.filter((r) => r.id !== data.review.id)]);
      setComment("");
      showToast("Store review submitted!");
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-8">
      {/* Store Banner & Profile Card */}
      <div className="bg-white border border-gray-200 rounded-3xl overflow-hidden shadow-sm">
        <div className="h-44 sm:h-56 bg-emerald-800 relative">
          {store.bannerUrl && <img src={store.bannerUrl} alt={store.name} className="w-full h-full object-cover" />}
        </div>
        <div className="p-6 flex flex-col md:flex-row md:items-end justify-between gap-4 -mt-12 relative z-10">
          <div className="flex items-end gap-4">
            <img
              src={store.logoUrl || "/images/products/dorkar-cotton-kitchen-towel-set.svg"}
              alt={store.name}
              className="w-24 h-24 rounded-2xl border-4 border-white bg-white object-contain shadow-md"
            />
            <div className="pt-12 md:pt-0 space-y-1">
              <div className="flex items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-black text-gray-900">{store.name}</h1>
                {store.isVerified && (
                  <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 text-xs font-bold px-2.5 py-0.5 rounded-full">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Verified Seller
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
                <span className="font-semibold text-orange-600">{store.businessCategory}</span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-emerald-600" /> {store.area}, {store.district}
                </span>
                <span className="flex items-center gap-1 font-bold text-gray-900">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {store.rating.toFixed(1)} ({reviews.length} reviews)
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setChatOpen(true)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-3 rounded-xl text-sm flex items-center justify-center gap-2 shadow-sm shrink-0"
          >
            <MessageCircle className="w-4 h-4" /> Contact Seller
          </button>
        </div>

        <div className="px-6 pb-6 border-t border-gray-100 pt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-gray-600">
          <p className="md:col-span-2 leading-relaxed">{store.description}</p>
          <div className="bg-gray-50 rounded-xl p-3 space-y-1">
            <div><strong>Shipping:</strong> ৳{store.shippingFee} (Free ≥ ৳{store.freeShippingMin})</div>
            <div><strong>Cash on Delivery:</strong> {store.codEnabled ? "Available" : "Online Payment Only"}</div>
            {store.policies && <div><strong>Policy:</strong> {store.policies}</div>}
          </div>
        </div>
      </div>

      {/* Category Filter */}
      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCat("ALL")}
            className={`px-4 py-2 rounded-xl text-xs font-bold ${selectedCat === "ALL" ? "bg-emerald-600 text-white" : "bg-gray-100 text-gray-700"}`}
          >
            All Products ({store.products.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCat(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-bold ${selectedCat === cat ? "bg-emerald-600 text-white" : "bg-gray-100 text-gray-700"}`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Store Products */}
      {visibleProducts.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center text-sm text-gray-500">
          This store has not published any products yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {visibleProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}

      {/* Store Reviews */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4">
        <form onSubmit={handleReviewSubmit} className="lg:col-span-5 bg-white border border-gray-200 rounded-2xl p-5 space-y-3 text-sm h-fit">
          <h2 className="font-bold text-gray-900 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-700" /> Rate {store.name}
          </h2>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((s) => (
              <button key={s} type="button" onClick={() => setRating(s)}>
                <Star className={`w-5 h-5 ${s <= rating ? "fill-amber-400 text-amber-400" : "text-gray-300"}`} />
              </button>
            ))}
          </div>
          <textarea
            required
            rows={3}
            placeholder="Share your experience with this seller..."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
          />
          <button type="submit" className="bg-emerald-600 text-white font-bold px-5 py-2.5 rounded-xl text-xs">
            Submit Store Review
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="font-bold text-gray-900">Store Reviews ({reviews.length})</h2>
          {reviews.length === 0 ? (
            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6 text-xs text-gray-500">
              No store reviews yet.
            </div>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="bg-white border border-gray-200 rounded-2xl p-4 space-y-1 text-sm">
                <div className="flex justify-between">
                  <strong>{r.user.name}</strong>
                  <span className="text-amber-500 font-bold">{"★".repeat(r.rating)}</span>
                </div>
                <p className="text-gray-600 text-xs">{r.comment}</p>
              </div>
            ))
          )}
        </div>
      </section>

      {chatOpen && (
        <ChatWidget
          storeId={store.id}
          storeName={store.name}
          isOnline={isOnline}
          onClose={() => setChatOpen(false)}
        />
      )}
    </div>
  );
}
