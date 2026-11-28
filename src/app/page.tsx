import React from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ProductCard, ProductCardData } from "@/components/ProductCard";
import { FlashSaleCountdown, HeroSlider, RecentlyViewedSection } from "@/components/HomeClientWidgets";

export const dynamic = "force-dynamic";

function ProductSection({
  title,
  subtitle,
  href,
  products,
  accent = "emerald",
}: {
  title: string;
  subtitle?: string;
  href: string;
  products: ProductCardData[];
  accent?: "emerald" | "orange";
}) {
  if (products.length === 0) return null;
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-gray-100 pb-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900">{title}</h2>
          {subtitle && <p className="text-xs sm:text-sm text-gray-500 mt-0.5">{subtitle}</p>}
        </div>
        <Link
          href={href}
          className={`text-sm font-bold hover:underline ${
            accent === "orange" ? "text-orange-600" : "text-emerald-700"
          }`}
        >
          View All →
        </Link>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}

export default async function HomePage() {
  const [heroBanners, midBanners, categories, flashSale, allProducts, featuredStores] = await Promise.all([
    prisma.banner.findMany({
      where: { isActive: true, placement: "HERO" },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.banner.findMany({
      where: { isActive: true, placement: "MID_PROMO" },
      orderBy: { sortOrder: "asc" },
      take: 1,
    }),
    prisma.category.findMany({
      where: { isActive: true, parentId: null },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.flashSale.findFirst({
      where: { isActive: true, endsAt: { gt: new Date() } },
      orderBy: { endsAt: "asc" },
    }),
    prisma.product.findMany({
      where: { isActive: true, approvalStatus: "APPROVED" },
      include: {
        brand: { select: { name: true, slug: true } },
        category: { select: { name: true, slug: true } },
        store: { select: { id: true, name: true, slug: true, isVerified: true } },
      },
      orderBy: { soldCount: "desc" },
    }),
    prisma.store.findMany({
      where: { status: "APPROVED" },
      include: { _count: { select: { products: true } } },
      orderBy: [{ isFeatured: "desc" }, { rating: "desc" }],
      take: 6,
    }),
  ]);

  const byCat = (slugs: string[]) =>
    allProducts.filter((p) => p.category && slugs.includes(p.category.slug)).slice(0, 5);

  const flashSaleProducts = allProducts.filter((p) => p.isFlashSale).slice(0, 5);
  const bestSellers = allProducts.filter((p) => p.isBestSeller).slice(0, 5);
  const trending = allProducts.filter((p) => p.isTrending).slice(0, 5);
  const newArrivals = [...allProducts]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 5);
  const dailyEssentials = allProducts.filter((p) => p.isDailyEssential).slice(0, 5);
  const fruitsVeg = byCat(["fruits-vegetables"]);
  const meatFish = byCat(["fish-meat"]);
  const dairyEggs = byCat(["milk-dairy-eggs"]);
  const snacksBev = byCat(["snacks-chocolates", "drinks-beverages", "bakery-biscuits"]);
  const household = byCat(["cleaning-supplies", "home-kitchen"]);
  const beautyPersonal = byCat(["health-beauty", "personal-care"]);
  const babyCare = byCat(["baby-food-care"]);
  const electronicsLifestyle = byCat(["electronics", "fashion-lifestyle", "stationery", "pet-care"]);
  const recommended = allProducts.filter((p) => p.isFeatured || p.rating >= 4.7).slice(0, 5);

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-12">
      {/* Hero Slider */}
      <HeroSlider banners={heroBanners} />

      {/* Featured Categories Strip */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900">Shop by Category</h2>
          <Link href="/products" className="text-sm font-bold text-emerald-700 hover:underline">
            All {categories.length} Categories →
          </Link>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 gap-3">
          {categories.slice(0, 14).map((cat) => (
            <Link
              key={cat.id}
              href={`/categories/${cat.slug}`}
              className="group bg-white border border-gray-200 hover:border-emerald-400 hover:shadow-md rounded-2xl p-3 text-center transition-all flex flex-col items-center justify-center gap-1.5"
            >
              <span className="text-3xl group-hover:scale-110 transition-transform">{cat.icon || "🛒"}</span>
              <span className="text-xs font-bold text-gray-800 group-hover:text-emerald-700 line-clamp-2">
                {cat.name}
              </span>
              <span className="text-[10px] text-gray-400 line-clamp-1">{cat.nameBn}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Flash Sale Section with Countdown */}
      {flashSaleProducts.length > 0 && (
        <section className="bg-gradient-to-br from-orange-50 via-white to-amber-50 border border-orange-200 rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="bg-orange-500 text-white text-xs font-black px-2.5 py-1 rounded-full uppercase">
                  ⚡ Flash Sale
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-gray-900">
                  {flashSale?.title || "DORKAR Flash Deals"}
                </h2>
              </div>
              <p className="text-xs text-gray-600 mt-1">
                {flashSale?.subtitle || "Limited-time offers on top groceries & essentials"}
              </p>
            </div>
            <div className="flex items-center gap-4">
              {flashSale && <FlashSaleCountdown endsAtIso={flashSale.endsAt.toISOString()} />}
              <Link href="/products?flashSale=true" className="text-sm font-bold text-orange-600 hover:underline">
                View All →
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {flashSaleProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Best Sellers */}
      <ProductSection
        title="Best Sellers"
        subtitle="Most popular products loved by Bangladeshi families"
        href="/products?section=best-sellers"
        products={bestSellers}
      />

      {/* Featured Marketplace Stores */}
      {featuredStores.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-gray-100 pb-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900">Featured Shops &amp; Popular Sellers</h2>
              <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                Shop directly from verified Bangladeshi stores — or{" "}
                <Link href="/sell" className="text-orange-600 font-bold hover:underline">open your own store for free</Link>
              </p>
            </div>
            <Link href="/stores" className="text-sm font-bold text-emerald-700 hover:underline">
              Explore All Shops →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {featuredStores.map((st) => (
              <Link
                key={st.id}
                href={`/store/${st.slug}`}
                className="bg-white border border-gray-200 hover:border-emerald-400 hover:shadow-md rounded-2xl p-4 text-center transition-all flex flex-col items-center gap-2"
              >
                <img
                  src={st.logoUrl || "/images/products/dorkar-cotton-kitchen-towel-set.svg"}
                  alt={st.name}
                  className="w-14 h-14 rounded-xl object-contain bg-gray-50 border p-1"
                />
                <div className="font-bold text-xs text-gray-900 line-clamp-1">{st.name}</div>
                <div className="text-[10px] text-emerald-700 font-semibold">{st._count.products} Products</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Mid Promo Banner */}
      {midBanners[0] && (
        <section className="rounded-3xl overflow-hidden border border-emerald-200 bg-emerald-800 text-white p-6 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-md">
          <div className="space-y-2 max-w-xl">
            <span className="inline-block bg-orange-500 text-white text-xs font-bold px-3 py-1 rounded-full">
              {midBanners[0].titleBn || "Special Offer"}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black">{midBanners[0].title}</h2>
            <p className="text-sm text-emerald-100">{midBanners[0].subtitle}</p>
          </div>
          <Link
            href={midBanners[0].ctaLink}
            className="bg-white text-emerald-800 hover:bg-orange-500 hover:text-white font-extrabold px-6 py-3 rounded-xl text-sm shadow transition-colors shrink-0"
          >
            {midBanners[0].ctaText} →
          </Link>
        </section>
      )}

      {/* Daily Grocery Essentials */}
      <ProductSection
        title="Daily Grocery Essentials"
        subtitle="Rice, oil, atta, dal, spices & everyday staples"
        href="/products?section=daily-essentials"
        products={dailyEssentials}
      />

      {/* Trending Products */}
      <ProductSection
        title="Trending Now"
        subtitle="Fast-moving deals across DORKAR today"
        href="/products?section=trending"
        products={trending}
        accent="orange"
      />

      {/* New Arrivals */}
      <ProductSection
        title="New Arrivals"
        subtitle="Freshly stocked items in our superstore"
        href="/products?sort=newest"
        products={newArrivals}
      />

      {/* Category Spotlights */}
      <ProductSection title="Fruits & Vegetables" href="/categories/fruits-vegetables" products={fruitsVeg} />
      <ProductSection title="Meat & Fish" href="/categories/fish-meat" products={meatFish} />
      <ProductSection title="Dairy & Eggs" href="/categories/milk-dairy-eggs" products={dairyEggs} />
      <ProductSection title="Snacks & Beverages" href="/categories/snacks-chocolates" products={snacksBev} />
      <ProductSection title="Household Essentials" href="/categories/cleaning-supplies" products={household} />
      <ProductSection title="Beauty & Personal Care" href="/categories/health-beauty" products={beautyPersonal} />
      <ProductSection title="Baby Care" href="/categories/baby-food-care" products={babyCare} />
      <ProductSection title="Electronics & Lifestyle" href="/categories/electronics" products={electronicsLifestyle} />

      {/* Recently Viewed & Recommended */}
      <RecentlyViewedSection />

      <ProductSection
        title="Recommended for You"
        subtitle="Top-rated picks curated for your household"
        href="/products?sort=rating"
        products={recommended}
      />
    </div>
  );
}
