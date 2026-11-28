"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  Heart,
  MapPin,
  Menu,
  Package,
  Search,
  ShieldCheck,
  ShoppingCart,
  User,
  X,
} from "lucide-react";
import { useStore } from "./StoreProvider";
import { formatBDT } from "@/lib/format";

interface CategoryNav {
  id: string;
  name: string;
  nameBn: string;
  slug: string;
  icon: string | null;
  children: { id: string; name: string; nameBn: string; slug: string }[];
}

interface SearchSuggestions {
  products: {
    id: string;
    name: string;
    slug: string;
    regularPrice: number;
    discountPrice?: number | null;
    images: string[];
    unit: string;
  }[];
  categories: { id: string; name: string; slug: string; icon: string | null }[];
  brands: { id: string; name: string; slug: string }[];
  popularSearches: string[];
}

export function Header() {
  const router = useRouter();
  const { user, cartCount, cartSubtotal, wishlistIds, selectedArea, deliveryAreas, setSelectedArea, setIsCartOpen, logout } =
    useStore();

  const [categories, setCategories] = useState<CategoryNav[]>([]);
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  // Search state
  const [query, setQuery] = useState("");
  const [searchCat, setSearchCat] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<SearchSuggestions | null>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => setCategories(d.categories || []))
      .catch(() => {});

    try {
      const saved = JSON.parse(localStorage.getItem("dorkar_recent_searches") || "[]");
      if (Array.isArray(saved)) setRecentSearches(saved);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetch(`/api/search/suggestions?q=${encodeURIComponent(query)}`)
        .then((r) => r.json())
        .then((d) => setSuggestions(d))
        .catch(() => {});
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const executeSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    const nextRecent = [clean, ...recentSearches.filter((r) => r !== clean)].slice(0, 6);
    setRecentSearches(nextRecent);
    localStorage.setItem("dorkar_recent_searches", JSON.stringify(nextRecent));
    setSearchFocused(false);
    const params = new URLSearchParams();
    params.set("q", clean);
    if (searchCat) params.set("category", searchCat);
    router.push(`/products?${params.toString()}`);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#131921] text-white shadow-md">
      {/* Top announcement & delivery bar */}
      <div className="bg-[#004C3F] text-white text-xs py-1.5 px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="bg-[#FF9900] text-[#131921] font-black px-2 py-0.5 rounded text-[10px] uppercase">Offer</span>
            <span>
              Free delivery on orders over ৳{selectedArea.freeDeliveryMin.toLocaleString()} in {selectedArea.area} • Use{" "}
              <strong className="text-[#95BF47]">DORKAR10</strong> for 10% OFF
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-4 text-emerald-100">
            <Link href="/track-order" className="hover:text-white flex items-center gap-1">
              <Package className="w-3.5 h-3.5" /> Track Order
            </Link>
            <span>Hotline: +880 9612-345678</span>
          </div>
        </div>
      </div>

      {/* Main Amazon-Dark Header */}
      <div className="max-w-7xl mx-auto px-4 py-2.5 flex items-center gap-3 lg:gap-4">
        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="lg:hidden p-2 rounded-lg border border-slate-700 text-white hover:bg-[#232F3E]"
          aria-label="Toggle Menu"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>

        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#004C3F] to-[#166534] flex items-center justify-center shadow-sm border border-[#95BF47]/50">
            <span className="text-white font-black text-lg leading-none">দ</span>
          </div>
          <div className="leading-tight">
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-black tracking-tight text-white">দরকার</span>
              <span className="text-xs font-extrabold tracking-widest text-[#FF9900] uppercase">DORKAR</span>
            </div>
            <p className="text-[10px] text-slate-300 font-medium hidden sm:block">Bangladesh Marketplace</p>
          </div>
        </Link>

        {/* Delivery Location Selector */}
        <button
          type="button"
          onClick={() => setLocationModalOpen(true)}
          className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-700 hover:border-[#FF9900] bg-[#232F3E] text-left shrink-0 transition-colors"
        >
          <MapPin className="w-4 h-4 text-[#FF9900] shrink-0" />
          <div className="leading-tight">
            <div className="text-[10px] text-slate-300">Deliver to</div>
            <div className="text-xs font-bold text-white max-w-[120px] truncate">
              {selectedArea.area}, {selectedArea.district}
            </div>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
        </button>

        {/* Amazon-style Search Bar with Category Selector */}
        <div ref={searchRef} className="relative flex-1 max-w-2xl">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              executeSearch(query);
            }}
            className="flex items-center rounded-xl overflow-hidden bg-white ring-2 ring-transparent focus-within:ring-[#FF9900]"
          >
            <select
              value={searchCat}
              onChange={(e) => setSearchCat(e.target.value)}
              aria-label="Search category"
              className="hidden sm:block bg-slate-100 text-[#212326] text-xs font-semibold px-2.5 py-2.5 border-r border-slate-200 max-w-[130px] truncate focus:outline-none"
            >
              <option value="">All</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>{c.name}</option>
              ))}
            </select>
            <input
              type="text"
              value={query}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products, brands, or Dorkar shops..."
              className="w-full px-3.5 py-2 text-sm text-[#212326] placeholder-slate-400 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="px-2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              className="bg-[#FF9900] hover:bg-[#e68a00] text-[#131921] px-4 py-2.5 flex items-center justify-center transition-colors font-bold"
              aria-label="Search"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>

          {/* Search Suggestions Dropdown */}
          {searchFocused && suggestions && (
            <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-gray-200 rounded-2xl shadow-xl z-50 p-4 max-h-[75vh] overflow-y-auto">
              {!query.trim() ? (
                <div className="space-y-4">
                  {recentSearches.length > 0 && (
                    <div>
                      <div className="text-xs font-bold text-gray-500 uppercase mb-2">Recent Searches</div>
                      <div className="flex flex-wrap gap-2">
                        {recentSearches.map((term) => (
                          <button
                            key={term}
                            type="button"
                            onClick={() => executeSearch(term)}
                            className="text-xs px-3 py-1.5 rounded-full bg-gray-100 hover:bg-emerald-50 hover:text-emerald-700 text-gray-700"
                          >
                            {term}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-bold text-gray-500 uppercase mb-2">Popular Searches</div>
                    <div className="flex flex-wrap gap-2">
                      {suggestions.popularSearches.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => executeSearch(term)}
                          className="text-xs px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-medium"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {suggestions.categories.length > 0 && (
                    <div>
                      <div className="text-xs font-bold text-gray-500 uppercase mb-1.5">Categories</div>
                      <div className="flex flex-wrap gap-2">
                        {suggestions.categories.map((c) => (
                          <Link
                            key={c.id}
                            href={`/categories/${c.slug}`}
                            onClick={() => setSearchFocused(false)}
                            className="text-xs px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-emerald-50 text-gray-800 font-medium"
                          >
                            {c.icon} {c.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                  {suggestions.brands.length > 0 && (
                    <div>
                      <div className="text-xs font-bold text-gray-500 uppercase mb-1.5">Brands</div>
                      <div className="flex flex-wrap gap-2">
                        {suggestions.brands.map((b) => (
                          <Link
                            key={b.id}
                            href={`/products?brand=${b.slug}`}
                            onClick={() => setSearchFocused(false)}
                            className="text-xs px-3 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-800 font-medium"
                          >
                            {b.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-bold text-gray-500 uppercase mb-1.5">Products</div>
                    {suggestions.products.length === 0 ? (
                      <div className="text-sm text-gray-500 py-2">
                        No direct matches for &ldquo;{query}&rdquo;.{" "}
                        <button
                          type="button"
                          onClick={() => executeSearch(query)}
                          className="text-emerald-700 font-semibold underline"
                        >
                          Search all products
                        </button>
                      </div>
                    ) : (
                      <div className="divide-y divide-gray-100">
                        {suggestions.products.map((p) => (
                          <Link
                            key={p.id}
                            href={`/products/${p.slug}`}
                            onClick={() => setSearchFocused(false)}
                            className="flex items-center gap-3 py-2 hover:bg-gray-50 rounded-lg px-2"
                          >
                            <img src={p.images[0]} alt={p.name} className="w-10 h-10 object-contain rounded bg-gray-50" />
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-semibold text-gray-900 truncate">{p.name}</div>
                              <div className="text-xs text-gray-500">{p.unit}</div>
                            </div>
                            <div className="text-sm font-bold text-emerald-700">
                              {formatBDT(p.discountPrice ?? p.regularPrice)}
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Actions: Account, Wishlist, Cart */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Account */}
          <div className="relative">
            {user ? (
              <button
                type="button"
                onClick={() => setAccountOpen((v) => !v)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl hover:bg-[#232F3E] text-white"
              >
                <User className="w-5 h-5 text-[#95BF47]" />
                <div className="hidden sm:block text-left leading-tight">
                  <div className="text-[10px] text-slate-300">Hello,</div>
                  <div className="text-xs font-bold text-white max-w-[90px] truncate">{user.name}</div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
              </button>
            ) : (
              <Link
                href="/auth/login"
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-700 hover:border-[#FF9900] text-xs font-semibold text-white"
              >
                <User className="w-4 h-4 text-[#FF9900]" />
                <span className="hidden sm:inline">Sign In</span>
              </Link>
            )}

            {accountOpen && user && (
              <div
                onMouseLeave={() => setAccountOpen(false)}
                className="absolute right-0 top-full mt-1.5 w-52 bg-white border border-gray-200 rounded-xl shadow-xl py-2 z-50 text-sm"
              >
                <div className="px-4 py-2 border-b border-gray-100">
                  <div className="font-bold text-gray-900 truncate">{user.name}</div>
                  <div className="text-xs text-gray-500 truncate">{user.email}</div>
                </div>
                <Link href="/account" onClick={() => setAccountOpen(false)} className="block px-4 py-2 hover:bg-emerald-50 text-gray-700">
                  My Account &amp; Orders
                </Link>
                <Link href="/track-order" onClick={() => setAccountOpen(false)} className="block px-4 py-2 hover:bg-emerald-50 text-gray-700">
                  Track Order
                </Link>
                {user.store ? (
                  <Link href="/seller" onClick={() => setAccountOpen(false)} className="block px-4 py-2 hover:bg-emerald-50 text-emerald-700 font-semibold">
                    Seller Dashboard ({user.store.name})
                  </Link>
                ) : (
                  <Link href="/sell" onClick={() => setAccountOpen(false)} className="block px-4 py-2 hover:bg-orange-50 text-orange-600 font-semibold">
                    Open Free Store
                  </Link>
                )}
                {["ADMIN", "SUPER_ADMIN", "MANAGER", "ORDER_MANAGER", "PRODUCT_MANAGER", "SUPPORT_STAFF"].includes(user.role) && (
                  <Link
                    href="/admin"
                    onClick={() => setAccountOpen(false)}
                    className="flex items-center gap-1.5 px-4 py-2 hover:bg-orange-50 text-orange-600 font-semibold"
                  >
                    <ShieldCheck className="w-4 h-4" /> Admin Dashboard
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    logout();
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-red-50 text-red-600 border-t border-gray-100 mt-1"
                >
                  Sign Out
                </button>
              </div>
            )}
          </div>

          {/* Wishlist */}
          <Link
            href="/account?tab=wishlist"
            className="relative p-2 rounded-xl hover:bg-[#232F3E] text-white"
            aria-label="Wishlist"
          >
            <Heart className="w-5 h-5" />
            {wishlistIds.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 bg-[#FF9900] text-[#131921] text-[10px] font-black w-4 h-4 rounded-full flex items-center justify-center">
                {wishlistIds.length}
              </span>
            )}
          </Link>

          {/* Cart Button */}
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="flex items-center gap-2 bg-[#004C3F] hover:bg-[#003b31] text-white px-3.5 py-2 rounded-xl transition-colors shadow-sm border border-[#95BF47]/40"
          >
            <div className="relative">
              <ShoppingCart className="w-5 h-5" />
              <span className="absolute -top-2 -right-2 bg-[#FF9900] text-[#131921] text-[10px] font-black min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center">
                {cartCount}
              </span>
            </div>
            <span className="hidden sm:inline text-xs font-bold">{formatBDT(cartSubtotal)}</span>
          </button>
        </div>
      </div>

      {/* Responsive Secondary Dark Navigation Bar */}
      <nav className="hidden lg:block bg-[#232F3E] text-slate-100 relative">
        <div className="max-w-7xl mx-auto px-4 flex items-center gap-6 text-xs font-semibold h-10">
          <div
            className="relative h-full flex items-center"
            onMouseEnter={() => setMegaOpen(true)}
            onMouseLeave={() => setMegaOpen(false)}
          >
            <button
              type="button"
              onClick={() => setMegaOpen((v) => !v)}
              className="flex items-center gap-2 bg-[#004C3F] text-white px-3.5 py-1.5 rounded-lg text-xs font-bold hover:bg-[#003b31] transition-colors"
            >
              <Menu className="w-4 h-4" />
              All Categories ({categories.length})
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {megaOpen && (
              <div className="absolute left-0 top-full w-[960px] bg-white text-[#212326] border border-slate-200 rounded-b-2xl shadow-2xl p-6 z-50 grid grid-cols-3 gap-4 max-h-[70vh] overflow-y-auto">
                {categories.map((cat) => (
                  <div key={cat.id} className="space-y-1.5">
                    <Link
                      href={`/categories/${cat.slug}`}
                      onClick={() => setMegaOpen(false)}
                      className="flex items-center gap-2 font-bold text-[#212326] hover:text-[#004C3F] text-sm"
                    >
                      <span>{cat.icon}</span>
                      <span>{cat.name}</span>
                    </Link>
                    {cat.children.length > 0 && (
                      <div className="pl-6 flex flex-col gap-1">
                        {cat.children.map((sub) => (
                          <Link
                            key={sub.id}
                            href={`/categories/${sub.slug}`}
                            onClick={() => setMegaOpen(false)}
                            className="text-xs text-slate-500 hover:text-[#004C3F]"
                          >
                            {sub.name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <Link href="/products?flashSale=true" className="text-[#FF9900] font-bold hover:underline">
            ⚡ Today&apos;s Deals
          </Link>
          <Link href="/stores" className="hover:text-[#95BF47]">
            Explore Shops
          </Link>
          <Link href="/sell" className="text-[#95BF47] font-bold hover:underline">
            + Open Free Store
          </Link>
          <Link href="/products?section=best-sellers" className="hover:text-white">
            Best Sellers
          </Link>
          <Link href="/products?section=daily-essentials" className="hover:text-white">
            Daily Essentials
          </Link>
          <Link href="/categories/fruits-vegetables" className="hover:text-white">
            Fruits &amp; Veg
          </Link>
          <Link href="/categories/fish-meat" className="hover:text-white">
            Fish &amp; Meat
          </Link>
          <Link href="/products" className="ml-auto text-[#FF9900] font-bold hover:underline">
            All Products →
          </Link>
        </div>
      </nav>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-t border-gray-200 px-4 py-4 max-h-[75vh] overflow-y-auto space-y-3">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setLocationModalOpen(true);
            }}
            className="w-full flex items-center justify-between p-3 rounded-xl bg-emerald-50 text-emerald-900 text-xs font-semibold"
          >
            <span className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-orange-500" />
              Deliver to: {selectedArea.area}, {selectedArea.district}
            </span>
            <span>Change</span>
          </button>
          <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
            <Link href="/products?flashSale=true" onClick={() => setMobileMenuOpen(false)} className="p-2.5 rounded-lg bg-orange-50 text-orange-700">
              ⚡ Flash Sale
            </Link>
            <Link href="/track-order" onClick={() => setMobileMenuOpen(false)} className="p-2.5 rounded-lg bg-gray-100 text-gray-800">
              📦 Track Order
            </Link>
          </div>
          <div className="text-xs font-bold text-gray-500 uppercase pt-2">Categories</div>
          <div className="grid grid-cols-1 gap-1.5">
            {categories.map((c) => (
              <Link
                key={c.id}
                href={`/categories/${c.slug}`}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-gray-50 text-sm text-gray-800"
              >
                <span>
                  {c.icon} {c.name}
                </span>
                <span className="text-xs text-gray-400">{c.nameBn}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Location Selector Modal */}
      {locationModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-gray-900">Select Delivery Area</h3>
              <button type="button" onClick={() => setLocationModalOpen(false)} className="p-1 text-gray-500 hover:text-gray-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-gray-500">
              Delivery charges, minimum order, and free delivery thresholds update automatically based on your area.
            </p>
            <div className="max-h-72 overflow-y-auto divide-y divide-gray-100 border border-gray-200 rounded-xl">
              {deliveryAreas.map((area) => (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => {
                    setSelectedArea(area);
                    setLocationModalOpen(false);
                  }}
                  className={`w-full text-left px-4 py-3 flex items-center justify-between hover:bg-emerald-50 transition-colors ${
                    selectedArea.id === area.id ? "bg-emerald-50/80" : ""
                  }`}
                >
                  <div>
                    <div className="font-semibold text-sm text-gray-900">
                      {area.area}, {area.district}
                    </div>
                    <div className="text-xs text-gray-500">{area.estimatedWindow}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold text-emerald-700">৳{area.deliveryCharge}</div>
                    <div className="text-[10px] text-gray-400">Free ≥ ৳{area.freeDeliveryMin}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
