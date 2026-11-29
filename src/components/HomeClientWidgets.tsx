"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Flame } from "lucide-react";
import { useStore } from "./StoreProvider";
import { formatBDT } from "@/lib/format";

export interface BannerItem {
  id: string;
  title: string;
  titleBn: string | null;
  subtitle: string | null;
  imageUrl: string;
  ctaText: string;
  ctaLink: string;
}

export function HeroSlider({ banners }: { banners: BannerItem[] }) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (banners.length <= 1) return;
    const t = setInterval(() => setIdx((i) => (i + 1) % banners.length), 5000);
    return () => clearInterval(t);
  }, [banners.length]);

  if (banners.length === 0) return null;
  const active = banners[idx];

  return (
    <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden shadow-md border border-[#E5E7EB] bg-[#166534]">
      <div key={active.id} className="relative aspect-[16/9] sm:aspect-[16/7] min-h-[210px] sm:min-h-[320px]">
        <img src={active.imageUrl} alt={active.title} className="w-full h-full object-cover select-none" />
        <div className="absolute inset-0 flex items-center">
          <div className="px-5 sm:px-16 py-4 sm:py-6 max-w-full sm:max-w-2xl text-white space-y-2 sm:space-y-3 antialiased">
            {active.titleBn && (
              <span className="inline-block bg-[#F97316] text-white text-[10px] sm:text-xs font-bold px-2.5 sm:px-3.5 py-0.5 sm:py-1 rounded-full">
                {active.titleBn}
              </span>
            )}
            <h1 className="text-lg sm:text-4xl lg:text-[42px] font-black leading-tight tracking-tight break-words">
              {active.title}
            </h1>
            {active.subtitle && (
              <p className="text-xs sm:text-base text-slate-100 leading-relaxed max-w-xl line-clamp-2 sm:line-clamp-none">
                {active.subtitle}
              </p>
            )}
            <div className="pt-1 sm:pt-2">
              <Link
                href={active.ctaLink}
                className="inline-block bg-[#F97316] hover:bg-orange-600 text-white font-bold text-xs sm:text-sm px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl shadow transition-colors"
              >
                {active.ctaText} →
              </Link>
            </div>
          </div>
        </div>
      </div>

      {banners.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => setIdx((i) => (i - 1 + banners.length) % banners.length)}
            className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/80 hover:bg-white text-gray-800 items-center justify-center shadow"
            aria-label="Previous slide"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setIdx((i) => (i + 1) % banners.length)}
            className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/80 hover:bg-white text-gray-800 items-center justify-center shadow"
            aria-label="Next slide"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-2">
            {banners.map((b, i) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setIdx(i)}
                className={`h-2 rounded-full transition-all ${i === idx ? "w-6 bg-orange-500" : "w-2 bg-white/60"}`}
                aria-label={`Slide ${i + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function FlashSaleCountdown({ endsAtIso }: { endsAtIso: string }) {
  const [timeLeft, setTimeLeft] = useState({ h: 0, m: 0, s: 0 });

  useEffect(() => {
    const update = () => {
      const diff = Math.max(0, new Date(endsAtIso).getTime() - Date.now());
      const h = Math.floor(diff / (1000 * 60 * 60));
      const m = Math.floor((diff / (1000 * 60)) % 60);
      const s = Math.floor((diff / 1000) % 60);
      setTimeLeft({ h, m, s });
    };
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [endsAtIso]);

  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div className="flex items-center gap-2">
      <span className="flex items-center gap-1 text-xs font-bold text-orange-600 uppercase">
        <Flame className="w-4 h-4 fill-orange-500 text-orange-500" /> Ends in:
      </span>
      <div className="flex items-center gap-1 font-mono text-sm font-bold">
        <span className="bg-gray-900 text-white px-2 py-1 rounded-lg">{pad(timeLeft.h)}h</span>
        <span>:</span>
        <span className="bg-gray-900 text-white px-2 py-1 rounded-lg">{pad(timeLeft.m)}m</span>
        <span>:</span>
        <span className="bg-orange-500 text-white px-2 py-1 rounded-lg">{pad(timeLeft.s)}s</span>
      </div>
    </div>
  );
}

export function RecentlyViewedSection() {
  const { recentlyViewed } = useStore();
  if (recentlyViewed.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-extrabold text-gray-900">Recently Viewed Products</h2>
        <Link href="/products" className="text-sm font-semibold text-emerald-700 hover:underline">
          Browse All →
        </Link>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
        {recentlyViewed.slice(0, 6).map((p) => (
          <Link
            key={p.id}
            href={`/products/${p.slug}`}
            className="bg-white border border-gray-200 rounded-xl p-3 hover:border-emerald-400 hover:shadow transition-all"
          >
            <img src={p.images[0]} alt={p.name} className="w-full h-24 object-contain mb-2" />
            <div className="text-xs font-semibold text-gray-800 line-clamp-1">{p.name}</div>
            <div className="text-sm font-bold text-emerald-700 mt-1">
              {formatBDT(p.discountPrice ?? p.regularPrice)}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
