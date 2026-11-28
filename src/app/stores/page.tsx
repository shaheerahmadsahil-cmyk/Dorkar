"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, MapPin, Search, Star, Store } from "lucide-react";

interface StoreItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  district: string;
  area: string;
  businessCategory: string;
  isVerified: boolean;
  rating: number;
  reviewCount: number;
  _count: { products: number };
}

export default function StoresDirectoryPage() {
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/stores?q=${encodeURIComponent(q)}`)
      .then((r) => r.json())
      .then((d) => setStores(d.stores || []))
      .finally(() => setLoading(false));
  }, [q]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 flex items-center gap-2">
            <Store className="w-7 h-7 text-emerald-700" /> Explore DORKAR Shops
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Shop directly from verified Bangladeshi sellers &amp; local businesses.
          </p>
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-72">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search shops or categories..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white"
            />
          </div>
          <Link
            href="/sell"
            className="bg-orange-500 hover:bg-orange-600 text-white font-bold px-4 py-2.5 rounded-xl text-xs shrink-0"
          >
            + Open Free Shop
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-60 rounded-2xl bg-gray-100 animate-pulse" />
          ))}
        </div>
      ) : stores.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center text-sm text-gray-500">
          No shops matched your search.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {stores.map((s) => (
            <Link
              key={s.id}
              href={`/store/${s.slug}`}
              className="group bg-white border border-gray-200 rounded-2xl overflow-hidden hover:shadow-lg hover:border-emerald-300 transition-all flex flex-col"
            >
              <div className="h-28 bg-emerald-800 relative overflow-hidden">
                {s.bannerUrl && <img src={s.bannerUrl} alt={s.name} className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform" />}
              </div>
              <div className="p-5 pt-0 flex-1 flex flex-col">
                <div className="-mt-8 mb-3 flex items-end justify-between">
                  <img
                    src={s.logoUrl || "/images/products/dorkar-cotton-kitchen-towel-set.svg"}
                    alt={s.name}
                    className="w-16 h-16 rounded-2xl border-4 border-white bg-white object-contain shadow"
                  />
                  <span className="bg-emerald-50 text-emerald-800 text-[11px] font-bold px-2.5 py-1 rounded-full">
                    {s._count.products} Products
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <h2 className="font-extrabold text-lg text-gray-900 group-hover:text-emerald-700">{s.name}</h2>
                  {s.isVerified && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                </div>
                <div className="text-xs text-orange-600 font-semibold mt-0.5">{s.businessCategory}</div>
                <p className="text-xs text-gray-500 mt-2 line-clamp-2">{s.description}</p>
                <div className="mt-auto pt-4 flex items-center justify-between text-xs text-gray-500 border-t border-gray-100">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600" /> {s.area}, {s.district}
                  </span>
                  <span className="flex items-center gap-1 font-bold text-gray-800">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {s.rating.toFixed(1)} ({s.reviewCount})
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
