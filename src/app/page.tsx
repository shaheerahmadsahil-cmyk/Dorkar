import React from "react";
import Link from "next/link";
import { CheckCircle2, Star, Store as StoreIcon, ArrowRight } from "lucide-react";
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
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[#1E293B] tracking-tight">{title}</h2>
          {subtitle && <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        <Link
          href={href}
          className={`text-xs sm:text-sm font-bold inline-flex items-center gap-1 hover:underline ${
            accent === "orange" ? "text-orange-600" : "text-[#16A34A]"
          }`}
        >
          View All <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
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
      include: { _count: { select: { products: { where: { isActive: true, approvalStatus: "APPROVED" } } } } },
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
      {/* Hero Carousel + Free Store Builder Promo */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8">
          <HeroSlider banners={heroBanners} />
        </div>
        <div className="lg:col-span-4 bg-gradient-to-br from-[#166534] to-[#16A34A] text-white rounded-3xl p-6 sm:p-7 flex flex-col justify-between shadow-md border border-green-700">
          <div className="space-y-3">
            <span className="inline-block bg-orange-500 text-white text-[11px] font-black px-3 py-1 rounded-full uppercase tracking-wide">
              100% Free Online Shop
            </span>
            <h2 className="text-2xl font-black leading-snug">
              Sell Your Products on দরকার (DORKAR)
            </h2>
            <p className="text-xs sm:text-sm text-green-100 leading-relaxed">
              Launch your own Bangladeshi online store in 2 minutes. Zero monthly fees, built-in courier &amp; bKash/COD support.
            </p>
          </div>
          <div className="pt-5 flex flex-wrap gap-2.5">
            <Link
              href="/sell"
              className="flex-1 text-center bg-white text-[#166534] hover:bg-orange-500 hover:text-white font-extrabold text-xs sm:text-sm px-4 py-3 rounded-xl shadow transition-colors"
            >
              Open Free Store →
            </Link>
            <Link
              href="/stores"
              className="text-center bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm px-4 py-3 rounded-xl transition-colors"
            >
              Explore Shops
            </Link>
          </div>
        </div>
      </section>

      {/* Featured Categories */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-[#1E293B]">Featured Categories</h2>
            <p className="text-xs text-slate-500">Fresh groceries &amp; daily marketplace essentials</p>
          </div>
          <Link href="/products" className="text-xs sm:text-sm font-bold text-[#16A34A] hover:underline">
            View All Categories ({categories.length}) →
          </Link>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 gap-3">
          {categories.slice(0, 14).map((cat) => (
            <Link
              key={cat.id}
              href={`/categories/${cat.slug}`}
              className="group bg-white border border-slate-200 hover:border-[#16A34A] hover:shadow-md hover:-translate-y-0.5 rounded-2xl p-3.5 text-center transition-all flex flex-col items-center justify-center gap-2"
            >
              <div className="w-12 h-12 rounded-2xl bg-green-50 group-hover:bg-green-100 flex items-center justify-center text-2xl transition-colors">
                {cat.icon || "🛒"}
              </div>
              <span className="text-xs font-bold text-[#1E293B] group-hover:text-[#16A34A] line-clamp-2">
                {cat.name}
              </span>
              <span className="text-[10px] text-slate-400 line-clamp-1">{cat.nameBn}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Flash Sale Section with Countdown */}
      {flashSaleProducts.length > 0 && (
        <section className="bg-gradient-to-br from-orange-50 via-white to-amber-50 border border-orange-200 rounded-3xl p-5 sm:p-6 space-y-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="bg-orange-500 text-white text-xs font-black px-2.5 py-1 rounded-full uppercase">
                  ⚡ Flash Sale
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-[#1E293B]">
                  {flashSale?.title || "DORKAR Flash Deals"}
                </h2>
              </div>
              <p className="text-xs text-slate-600 mt-1">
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
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
            {flashSaleProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Featured Multi-Vendor Stores */}
      {featuredStores.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-[#1E293B] flex items-center gap-2">
                <StoreIcon className="w-6 h-6 text-[#16A34A]" /> Featured Marketplace Stores
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Shop directly from verified Bangladeshi sellers across the country
              </p>
            </div>
            <Link href="/stores" className="text-xs sm:text-sm font-bold text-[#16A34A] hover:underline">
              Explore All Shops →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {featuredStores.map((st) => (
              <div
                key={st.id}
                className="group bg-white border border-slate-200 hover:border-[#16A34A] rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-all flex flex-col"
              >
                <div className="h-24 bg-[#166534] relative overflow-hidden">
                  {st.bannerUrl && (
                    <img
                      src={st.bannerUrl}
                      alt={st.name}
                      className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-300"
                    />
                  )}
                </div>
                <div className="p-4 pt-0 flex-1 flex flex-col">
                  <div className="-mt-7 mb-2 flex items-end justify-between">
                    <img
                      src={st.logoUrl || "/images/products/dorkar-cotton-kitchen-towel-set.svg"}
                      alt={st.name}
                      className="w-14 h-14 rounded-xl border-2 border-white bg-white object-contain shadow"
                    />
                    <span className="bg-green-50 text-[#166534] text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                      {st._count.products} Products
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-extrabold text-base text-[#1E293B] truncate">{st.name}</h3>
                    {st.isVerified && <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />}
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 mt-1">
                    <span>{st.businessCategory}</span>
                    <span className="flex items-center gap-1 font-bold text-slate-800">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {st.rating.toFixed(1)}
                    </span>
                  </div>
                  <Link
                    href={`/store/${st.slug}`}
                    className="mt-4 w-full text-center bg-[#16A34A] hover:bg-[#166534] text-white font-bold text-xs py-2.5 rounded-xl transition-colors"
                  >
                    Visit Store →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Best Sellers */}
      <ProductSection
        title="Best Selling Products"
        subtitle="Most popular products loved by Bangladeshi families"
        href="/products?section=best-sellers"
        products={bestSellers}
      />

      {/* Special Offers Banner */}
      {midBanners[0] && (
        <section className="rounded-3xl overflow-hidden border border-green-700 bg-gradient-to-r from-[#166534] to-[#16A34A] text-white p-6 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-md">
          <div className="space-y-2 max-w-xl">
            <span className="inline-block bg-orange-500 text-white text-xs font-bold px-3 py-1 rounded-full">
              {midBanners[0].titleBn || "Special Offer"}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black">{midBanners[0].title}</h2>
            <p className="text-sm text-green-100">{midBanners[0].subtitle}</p>
          </div>
          <Link
            href={midBanners[0].ctaLink}
            className="bg-white text-[#166534] hover:bg-orange-500 hover:text-white font-extrabold px-6 py-3 rounded-xl text-sm shadow transition-colors shrink-0"
          >
            {midBanners[0].ctaText} →
          </Link>
        </section>
      )}

      {/* Popular Grocery Products */}
      <ProductSection
        title="Popular Grocery Products"
        subtitle="Rice, oil, atta, dal, spices & everyday staples"
        href="/products?section=daily-essentials"
        products={dailyEssentials}
      />

      {/* Trending Products */}
      <ProductSection
        title="Trending Products"
        subtitle="Fast-moving deals across DORKAR today"
        href="/products?section=trending"
        products={trending}
        accent="orange"
      />

      {/* New Arrivals */}
      <ProductSection
        title="New Arrivals"
        subtitle="Freshly stocked items in our marketplace"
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

      {/* Open Your Free Store Promotional Section */}
      <section className="bg-white border-2 border-[#16A34A]/20 rounded-3xl p-6 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
        <div className="space-y-2 max-w-2xl">
          <span className="inline-block bg-green-100 text-[#166534] text-xs font-black px-3 py-1 rounded-full uppercase">
            For Bangladeshi Shop Owners &amp; Entrepreneurs
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-[#1E293B]">
            Open Your Free Store on দরকার (DORKAR) Today
          </h2>
          <p className="text-sm text-slate-600">
            Get your own customizable storefront URL, upload unlimited products, chat directly with customers, and manage orders &amp; payouts — with zero monthly subscription fees.
          </p>
        </div>
        <Link
          href="/sell"
          className="bg-[#16A34A] hover:bg-[#166534] text-white font-black px-7 py-3.5 rounded-xl text-sm shadow-md transition-colors shrink-0"
        >
          Start Selling Free →
        </Link>
      </section>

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
