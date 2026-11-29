"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Filter, SlidersHorizontal, Star, X } from "lucide-react";
import { ProductCard, ProductCardData } from "./ProductCard";
import { Breadcrumbs } from "./ui/DesignSystem";

interface CategoryOption {
  id: string;
  name: string;
  nameBn: string;
  slug: string;
  icon: string | null;
}

interface BrandOption {
  id: string;
  name: string;
  slug: string;
}

interface Props {
  title: string;
  subtitle?: string;
  initialCategorySlug?: string;
  initialQuery?: string;
  initialSection?: string;
  initialFlashSale?: boolean;
  initialSort?: string;
  initialBrandSlug?: string;
  categories: CategoryOption[];
  brands: BrandOption[];
  subcategories?: { id: string; name: string; nameBn: string; slug: string }[];
}

export function ProductListingView({
  title,
  subtitle,
  initialCategorySlug = "",
  initialQuery = "",
  initialSection = "",
  initialFlashSale = false,
  initialSort = "popular",
  initialBrandSlug = "",
  categories,
  brands,
  subcategories = [],
}: Props) {
  const [products, setProducts] = useState<ProductCardData[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [mobileFilters, setMobileFilters] = useState(false);

  // Filters
  const [categorySlug, setCategorySlug] = useState(initialCategorySlug);
  const [brandSlug, setBrandSlug] = useState(initialBrandSlug);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [inStock, setInStock] = useState(false);
  const [minDiscount, setMinDiscount] = useState("");
  const [minRating, setMinRating] = useState("");
  const [sort, setSort] = useState(initialSort);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    setCategorySlug(initialCategorySlug);
  }, [initialCategorySlug]);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (initialQuery) params.set("q", initialQuery);
    if (categorySlug) params.set("category", categorySlug);
    if (brandSlug) params.set("brand", brandSlug);
    if (minPrice) params.set("minPrice", minPrice);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (inStock) params.set("inStock", "true");
    if (minDiscount) params.set("minDiscount", minDiscount);
    if (minRating) params.set("minRating", minRating);
    if (initialSection) params.set("section", initialSection);
    if (initialFlashSale) params.set("flashSale", "true");
    params.set("sort", sort);
    params.set("page", String(page));
    params.set("limit", "20");

    fetch(`/api/products?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        setProducts(d.items || []);
        setTotal(d.total || 0);
        setTotalPages(d.totalPages || 1);
      })
      .finally(() => setLoading(false));
  }, [
    initialQuery,
    categorySlug,
    brandSlug,
    minPrice,
    maxPrice,
    inStock,
    minDiscount,
    minRating,
    initialSection,
    initialFlashSale,
    sort,
    page,
  ]);

  const resetFilters = () => {
    setCategorySlug(initialCategorySlug);
    setBrandSlug("");
    setMinPrice("");
    setMaxPrice("");
    setInStock(false);
    setMinDiscount("");
    setMinRating("");
    setPage(1);
  };

  const FilterPanel = () => (
    <div className="space-y-6 text-sm">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-gray-900 flex items-center gap-1.5">
          <Filter className="w-4 h-4 text-emerald-700" /> Filters
        </h3>
        <button type="button" onClick={resetFilters} className="text-xs text-orange-600 font-semibold hover:underline">
          Reset All
        </button>
      </div>

      {/* Price Range */}
      <div className="space-y-2">
        <div className="font-semibold text-gray-800">Price Range (৳)</div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            placeholder="Min"
            value={minPrice}
            onChange={(e) => {
              setMinPrice(e.target.value);
              setPage(1);
            }}
            className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs"
          />
          <span className="text-gray-400">-</span>
          <input
            type="number"
            placeholder="Max"
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value);
              setPage(1);
            }}
            className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs"
          />
        </div>
      </div>

      {/* Availability */}
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={inStock}
          onChange={(e) => {
            setInStock(e.target.checked);
            setPage(1);
          }}
          className="rounded text-emerald-600 focus:ring-emerald-500"
        />
        <span className="font-medium text-gray-700">In Stock Only</span>
      </label>

      {/* Discount */}
      <div className="space-y-1.5">
        <div className="font-semibold text-gray-800">Minimum Discount</div>
        {[
          { label: "Any", val: "" },
          { label: "10% or more", val: "10" },
          { label: "15% or more", val: "15" },
          { label: "20% or more", val: "20" },
        ].map((opt) => (
          <label key={opt.val} className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
            <input
              type="radio"
              name="discount"
              checked={minDiscount === opt.val}
              onChange={() => {
                setMinDiscount(opt.val);
                setPage(1);
              }}
            />
            <span>{opt.label}</span>
          </label>
        ))}
      </div>

      {/* Rating */}
      <div className="space-y-1.5">
        <div className="font-semibold text-gray-800">Customer Rating</div>
        {[4.5, 4, 3].map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => {
              setMinRating(minRating === String(r) ? "" : String(r));
              setPage(1);
            }}
            className={`w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border ${
              minRating === String(r)
                ? "border-emerald-500 bg-emerald-50 text-emerald-800 font-bold"
                : "border-gray-200 text-gray-700 hover:bg-gray-50"
            }`}
          >
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            <span>{r}+ Stars</span>
          </button>
        ))}
      </div>

      {/* Brands */}
      <div className="space-y-1.5">
        <div className="font-semibold text-gray-800">Brand</div>
        <select
          value={brandSlug}
          onChange={(e) => {
            setBrandSlug(e.target.value);
            setPage(1);
          }}
          className="w-full px-2.5 py-2 border border-gray-200 rounded-lg text-xs bg-white"
        >
          <option value="">All Brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.slug}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      {/* Categories */}
      {!initialCategorySlug && (
        <div className="space-y-1.5">
          <div className="font-semibold text-gray-800">Category</div>
          <select
            value={categorySlug}
            onChange={(e) => {
              setCategorySlug(e.target.value);
              setPage(1);
            }}
            className="w-full px-2.5 py-2 border border-gray-200 rounded-lg text-xs bg-white"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-5">
      <Breadcrumbs
        items={[
          { label: "Products", href: "/products" },
          ...(title !== "All Superstore Products" ? [{ label: title }] : []),
        ]}
      />

      {/* Header */}
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-[#171717]">{title}</h1>
          {subtitle && <p className="text-xs sm:text-sm text-[#737373] mt-0.5">{subtitle}</p>}
          <p className="text-xs text-[#15803D] font-bold mt-1">{total} products found</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileFilters(true)}
            className="lg:hidden flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E5E7EB] bg-white text-xs font-semibold hover:border-[#15803D]"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#15803D]" /> Filters
          </button>

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            aria-label="Sort products"
            className="px-3 py-2 rounded-xl border border-[#E5E7EB] bg-white text-xs font-semibold text-[#171717]"
          >
            <option value="popular">Sort: Popularity</option>
            <option value="newest">Sort: Newest</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="rating">Sort: Best Rated</option>
          </select>
        </div>
      </div>

      {/* Active Filter Chips */}
      {(brandSlug || minPrice || maxPrice || inStock || minDiscount || minRating) && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-[#737373]">Active Filters:</span>
          {brandSlug && (
            <button
              type="button"
              onClick={() => setBrandSlug("")}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-[#15803D] border border-emerald-200 font-semibold"
            >
              Brand: {brandSlug} <X className="w-3 h-3" />
            </button>
          )}
          {(minPrice || maxPrice) && (
            <button
              type="button"
              onClick={() => { setMinPrice(""); setMaxPrice(""); }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-[#15803D] border border-emerald-200 font-semibold"
            >
              Price: ৳{minPrice || "0"} – ৳{maxPrice || "∞"} <X className="w-3 h-3" />
            </button>
          )}
          {inStock && (
            <button
              type="button"
              onClick={() => setInStock(false)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-[#15803D] border border-emerald-200 font-semibold"
            >
              In Stock <X className="w-3 h-3" />
            </button>
          )}
          {minDiscount && (
            <button
              type="button"
              onClick={() => setMinDiscount("")}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-orange-50 text-[#F97316] border border-orange-200 font-semibold"
            >
              {minDiscount}%+ Off <X className="w-3 h-3" />
            </button>
          )}
          {minRating && (
            <button
              type="button"
              onClick={() => setMinRating("")}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold"
            >
              {minRating}★+ <X className="w-3 h-3" />
            </button>
          )}
          <button type="button" onClick={resetFilters} className="text-[#F97316] font-bold hover:underline ml-1">
            Clear All
          </button>
        </div>
      )}

      {/* Subcategories Pills */}
      {subcategories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {subcategories.map((sub) => (
            <Link
              key={sub.id}
              href={`/categories/${sub.slug}`}
              className="px-3.5 py-1.5 rounded-full border border-emerald-200 bg-white hover:bg-emerald-50 text-xs font-semibold text-emerald-800"
            >
              {sub.name} ({sub.nameBn})
            </Link>
          ))}
        </div>
      )}

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <aside className="hidden lg:block bg-white border border-gray-200 rounded-2xl p-5 h-fit sticky top-28">
          <FilterPanel />
        </aside>

        <div className="lg:col-span-3 space-y-6">
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-80 rounded-2xl bg-gray-100 animate-pulse" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center space-y-4">
              <div className="text-4xl">🔍</div>
              <h3 className="text-lg font-bold text-gray-900">No products matched your filters</h3>
              <p className="text-sm text-gray-500 max-w-md mx-auto">
                Try clearing some filters or explore our popular categories like Rice &amp; Dal, Oil &amp; Ghee, or Fresh Fruits &amp; Vegetables.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700"
                >
                  Clear Filters
                </button>
                <Link
                  href="/products"
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-xl text-xs font-bold hover:bg-gray-50"
                >
                  View All Products
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="flex justify-center gap-2 pt-4">
                  {Array.from({ length: totalPages }).map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setPage(idx + 1)}
                      className={`w-9 h-9 rounded-xl text-xs font-bold ${
                        page === idx + 1
                          ? "bg-emerald-600 text-white"
                          : "bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      {idx + 1}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFilters && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-start">
          <div className="bg-white w-80 max-w-full h-full p-5 overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <span className="font-bold">Filter Products</span>
              <button type="button" onClick={() => setMobileFilters(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <FilterPanel />
          </div>
        </div>
      )}
    </div>
  );
}
