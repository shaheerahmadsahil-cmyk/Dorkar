"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Heart, MessageCircle, Minus, Plus, ShieldCheck, ShoppingCart, Star, Store, Truck, Zap, ZoomIn } from "lucide-react";
import { useStore } from "./StoreProvider";
import { ProductCard, ProductCardData } from "./ProductCard";
import { RecentlyViewedSection } from "./HomeClientWidgets";
import { ChatWidget } from "./ChatWidget";
import { formatBDT } from "@/lib/format";

interface ReviewItem {
  id: string;
  rating: number;
  title: string | null;
  comment: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
  user: { name: string };
}

interface ProductDetailProps {
  product: ProductCardData & {
    sku: string;
    description: string;
    shortDescription: string | null;
    specifications: Record<string, string>;
    store?: {
      id: string;
      name: string;
      slug: string;
      isVerified: boolean;
      owner: { lastActiveAt: string };
    } | null;
    reviews: ReviewItem[];
  };
  relatedProducts: ProductCardData[];
  frequentlyBoughtTogether: ProductCardData[];
}

export function ProductDetailClient({
  product,
  relatedProducts,
  frequentlyBoughtTogether,
}: ProductDetailProps) {
  const router = useRouter();
  const { addToCart, toggleWishlist, wishlistIds, trackRecentlyViewed, user, showToast } = useStore();

  const [selectedImg, setSelectedImg] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });
  const [qty, setQty] = useState(1);
  const [chatOpen, setChatOpen] = useState(false);

  // Reviews state
  const [reviews, setReviews] = useState<ReviewItem[]>(product.reviews);
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState("");
  const [revComment, setRevComment] = useState("");
  const [revSubmitting, setRevSubmitting] = useState(false);

  const isWishlisted = wishlistIds.includes(product.id);
  const effectivePrice = product.discountPrice ?? product.regularPrice;
  const isOutOfStock = product.stock <= 0;

  useEffect(() => {
    trackRecentlyViewed({
      id: product.id,
      name: product.name,
      slug: product.slug,
      regularPrice: product.regularPrice,
      discountPrice: product.discountPrice,
      images: product.images,
      unit: product.unit,
    });
  }, [product, trackRecentlyViewed]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomPos({ x, y });
  };

  const handleBuyBundle = async () => {
    await addToCart(product.id, 1, false);
    for (const item of frequentlyBoughtTogether.slice(0, 2)) {
      if (item.stock > 0) await addToCart(item.id, 1, false);
    }
    showToast("Bundle added to your cart!");
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast("Please sign in to submit a review", "error");
      router.push("/auth/login");
      return;
    }
    setRevSubmitting(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          rating: revRating,
          title: revTitle,
          comment: revComment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not submit review", "error");
      } else {
        setReviews((prev) => [data.review, ...prev.filter((r) => r.id !== data.review.id)]);
        setRevTitle("");
        setRevComment("");
        showToast("Thank you for your review!");
      }
    } finally {
      setRevSubmitting(false);
    }
  };

  const images = product.images.length > 0 ? product.images : ["/images/products/aci-pure-miniket-rice-5kg.svg"];
  const specs = Object.entries(product.specifications || {});

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-12">
      {/* Breadcrumb */}
      <nav className="text-xs text-gray-500 flex items-center gap-2">
        <Link href="/" className="hover:text-emerald-700">Home</Link>
        <span>/</span>
        {product.category && (
          <>
            <Link href={`/categories/${product.category.slug}`} className="hover:text-emerald-700">
              {product.category.name}
            </Link>
            <span>/</span>
          </>
        )}
        <span className="text-gray-800 font-semibold truncate">{product.name}</span>
      </nav>

      {/* Top Product Hero */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 bg-white border border-gray-200 rounded-3xl p-5 sm:p-8 shadow-sm">
        {/* Image Gallery + Zoom */}
        <div className="lg:col-span-5 space-y-3">
          <div
            onMouseEnter={() => setZoomed(true)}
            onMouseLeave={() => setZoomed(false)}
            onMouseMove={handleMouseMove}
            className="relative aspect-square bg-gray-50 border border-gray-100 rounded-2xl overflow-hidden cursor-zoom-in flex items-center justify-center p-6"
          >
            <img
              src={images[selectedImg]}
              alt={product.name}
              style={
                zoomed
                  ? { transform: "scale(1.7)", transformOrigin: `${zoomPos.x}% ${zoomPos.y}%` }
                  : undefined
              }
              className="w-full h-full object-contain transition-transform duration-150"
            />
            <span className="absolute bottom-3 right-3 bg-white/90 text-gray-600 text-[11px] px-2.5 py-1 rounded-full border border-gray-200 flex items-center gap-1">
              <ZoomIn className="w-3.5 h-3.5" /> Hover to zoom
            </span>
          </div>

          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSelectedImg(i)}
                  className={`w-16 h-16 rounded-xl border p-1 bg-gray-50 shrink-0 ${
                    selectedImg === i ? "border-emerald-600 ring-2 ring-emerald-200" : "border-gray-200"
                  }`}
                >
                  <img src={img} alt="" className="w-full h-full object-contain" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {product.store && (
              <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                <Store className="w-3.5 h-3.5 text-emerald-700" />
                <Link href={`/store/${product.store.slug}`} className="font-bold text-emerald-800 hover:underline">
                  {product.store.name}
                </Link>
                <button
                  type="button"
                  onClick={() => setChatOpen(true)}
                  className="ml-1 inline-flex items-center gap-1 text-orange-600 font-bold hover:underline"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> Chat
                </button>
              </div>
            )}
            {product.brand && (
              <Link
                href={`/products?brand=${product.brand.slug}`}
                className="bg-emerald-50 text-emerald-800 font-bold px-3 py-1 rounded-full"
              >
                Brand: {product.brand.name}
              </Link>
            )}
            <span className="text-gray-500">SKU: {product.sku}</span>
            <span className="text-gray-500">• Pack: {product.unit}</span>
          </div>

          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900">{product.name}</h1>
            {product.nameBn && <p className="text-base text-gray-500 mt-1">{product.nameBn}</p>}
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
              <span className="text-sm font-bold text-gray-900">{product.rating.toFixed(1)}</span>
            </div>
            <span className="text-sm text-gray-500">{reviews.length} customer reviews</span>
            <span
              className={`ml-auto text-xs font-bold px-3 py-1 rounded-full ${
                isOutOfStock ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-800"
              }`}
            >
              {isOutOfStock ? "Out of Stock" : `In Stock (${product.stock} available)`}
            </span>
          </div>

          {/* Pricing */}
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 flex flex-wrap items-baseline gap-3">
            <span className="text-3xl font-black text-emerald-700">{formatBDT(effectivePrice)}</span>
            {product.discountPrice && product.discountPrice < product.regularPrice && (
              <>
                <span className="text-lg text-gray-400 line-through">{formatBDT(product.regularPrice)}</span>
                <span className="bg-orange-500 text-white text-xs font-bold px-2.5 py-1 rounded-full">
                  Save {product.discountPercent}%
                </span>
              </>
            )}
          </div>

          <p className="text-sm text-gray-700 leading-relaxed">{product.description}</p>

          {/* Quantity + Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            {!isOutOfStock && (
              <div className="flex items-center border border-gray-300 rounded-xl px-2 py-1.5 bg-white">
                <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="p-2 text-gray-600">
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 font-bold text-gray-900">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
                  className="p-2 text-gray-600"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => addToCart(product.id, qty, true)}
              className="flex-1 min-w-[160px] flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white font-bold py-3.5 px-6 rounded-xl shadow-sm transition-colors"
            >
              <ShoppingCart className="w-5 h-5" /> Add to Cart
            </button>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={async () => {
                const ok = await addToCart(product.id, qty, false);
                if (ok) router.push("/checkout");
              }}
              className="flex-1 min-w-[140px] flex items-center justify-center gap-2 bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white font-bold py-3.5 px-6 rounded-xl shadow-sm transition-colors"
            >
              <Zap className="w-5 h-5" /> Buy Now
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              className={`p-3.5 rounded-xl border ${
                isWishlisted ? "border-red-300 bg-red-50 text-red-500" : "border-gray-300 text-gray-600 hover:bg-gray-50"
              }`}
              aria-label="Wishlist"
            >
              <Heart className={`w-5 h-5 ${isWishlisted ? "fill-red-500" : ""}`} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs text-gray-600">
            <div className="flex items-center gap-2 bg-gray-50 p-3 rounded-xl">
              <Truck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Area-based scheduled delivery across Bangladesh</span>
            </div>
            <div className="flex items-center gap-2 bg-gray-50 p-3 rounded-xl">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>100% authentic &amp; quality-inspected items</span>
            </div>
          </div>

          {/* Specifications */}
          {specs.length > 0 && (
            <div className="pt-4">
              <h3 className="font-bold text-sm text-gray-900 mb-2">Product Specifications</h3>
              <div className="border border-gray-200 rounded-xl overflow-hidden text-xs">
                {specs.map(([k, v], i) => (
                  <div key={k} className={`grid grid-cols-3 px-4 py-2.5 ${i % 2 === 0 ? "bg-gray-50" : "bg-white"}`}>
                    <span className="font-semibold text-gray-600">{k}</span>
                    <span className="col-span-2 text-gray-900">{String(v)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Frequently Bought Together */}
      {frequentlyBoughtTogether.length > 0 && (
        <section className="bg-emerald-50/70 border border-emerald-200 rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-gray-900">Frequently Bought Together</h2>
              <p className="text-xs text-gray-600">Combine with popular daily essentials</p>
            </div>
            <button
              type="button"
              onClick={handleBuyBundle}
              className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow-sm"
            >
              Add Bundle to Cart
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {frequentlyBoughtTogether.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Customer Reviews */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 bg-white border border-gray-200 rounded-2xl p-6 h-fit space-y-4">
          <h2 className="text-lg font-extrabold text-gray-900">Write a Customer Review</h2>
          <form onSubmit={handleSubmitReview} className="space-y-3 text-sm">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Rating</label>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRevRating(star)}
                    className="p-1"
                  >
                    <Star className={`w-6 h-6 ${star <= revRating ? "fill-amber-400 text-amber-400" : "text-gray-300"}`} />
                  </button>
                ))}
              </div>
            </div>
            <input
              type="text"
              placeholder="Review headline (optional)"
              value={revTitle}
              onChange={(e) => setRevTitle(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
            />
            <textarea
              required
              rows={3}
              placeholder="Share your experience with this product..."
              value={revComment}
              onChange={(e) => setRevComment(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
            />
            <button
              type="submit"
              disabled={revSubmitting}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl text-sm"
            >
              {revSubmitting ? "Submitting..." : "Submit Review"}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-lg font-extrabold text-gray-900">Customer Reviews ({reviews.length})</h2>
          {reviews.length === 0 ? (
            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6 text-sm text-gray-500">
              No reviews yet. Be the first to review this product!
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.map((r) => (
                <div key={r.id} className="bg-white border border-gray-200 rounded-2xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-gray-900">{r.user.name}</span>
                    {r.isVerifiedPurchase && (
                      <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verified Purchase
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${i < r.rating ? "fill-amber-400 text-amber-400" : "text-gray-200"}`}
                      />
                    ))}
                    {r.title && <span className="ml-2 text-sm font-bold text-gray-800">{r.title}</span>}
                  </div>
                  <p className="text-sm text-gray-600">{r.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-extrabold text-gray-900">Related Products</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed */}
      <RecentlyViewedSection />

      {chatOpen && product.store && (
        <ChatWidget
          storeId={product.store.id}
          storeName={product.store.name}
          productId={product.id}
          productName={product.name}
          isOnline={Date.now() - new Date(product.store.owner.lastActiveAt).getTime() < 5 * 60 * 1000}
          onClose={() => setChatOpen(false)}
        />
      )}
    </div>
  );
}
