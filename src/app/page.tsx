import React from "react";
import Link from "next/link";
import { CheckCircle2, Star, Store as StoreIcon, ArrowRight, Quote } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { ProductCard, ProductCardData } from "@/components/ProductCard";
import { FlashSaleCountdown, HeroSlider, RecentlyViewedSection } from "@/components/HomeClientWidgets";

export const dynamic = "force-dynamic";

function ProductSection({
  title,
  subtitle,
  href,
  products,
  accent = "green",
}: {
  title: string;
  subtitle?: string;
  href: string;
  products: ProductCardData[];
  accent?: "green" | "orange";
}) {
  if (products.length === 0) return null;
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[#212326] tracking-tight">{title}</h2>
          {subtitle && <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        <Link
          href={href}
          className={`text-xs sm:text-sm font-bold inline-flex items-center gap-1 hover:underline ${
            accent === "orange" ? "text-[#d97706]" : "text-[#004C3F]"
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
  const [heroBanners, midBanners, categories, flashSale, allProducts, featuredStores, latestReviews] = await Promise.all([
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
      where: { isActive: true, startsAt: { lte: new Date() }, endsAt: { gt: new Date() } },
      orderBy: { endsAt: "asc" },
    }),
    prisma.product.findMany({
      where: {
        isActive: true,
        approvalStatus: "APPROVED",
        OR: [{ storeId: null }, { store: { status: "APPROVED" } }],
      },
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
    prisma.review.findMany({
      where: { rating: { gte: 4 } },
      include: {
        user: { select: { name: true } },
        product: { select: { name: true, slug: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 3,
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
  const fashionLifestyle = byCat(["fashion-lifestyle", "home-kitchen", "health-beauty", "personal-care"]);
  const electronics = byCat(["electronics", "stationery"]);
  const recommended = allProducts.filter((p) => p.isFeatured || p.rating >= 4.7).slice(0, 5);

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-12">
      {/* 1. Large Hero Banner + Shopify-style Store Promo Card */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8">
          <HeroSlider banners={heroBanners} />
        </div>
        <div className="lg:col-span-4 bg-[#004C3F] text-white rounded-3xl p-6 sm:p-8 flex flex-col justify-between shadow-md border border-[#95BF47]/30">
          <div className="space-y-3">
            <span className="inline-block bg-[#95BF47] text-[#131921] text-[11px] font-black px-3 py-1 rounded-full uppercase tracking-wide">
              Free Store Builder
            </span>
            <h2 className="text-2xl font-black leading-snug tracking-tight">
              Your Business. Your Store. Your Dorkar.
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
              Create your own free online shop, upload products, and start selling across Bangladesh.
            </p>
          </div>
          <div className="pt-5 flex flex-wrap gap-2.5">
            <Link
              href="/sell"
              className="flex-1 text-center bg-[#FF9900] hover:bg-[#e68a00] text-[#131921] font-black text-xs sm:text-sm px-4 py-3 rounded-xl shadow transition-colors"
            >
              Open Your Free Store
            </Link>
            <Link
              href="/stores"
              className="text-center bg-white/10 hover:bg-white/20 text-white font-bold text-xs sm:text-sm px-4 py-3 rounded-xl transition-colors"
            >
              Explore Shops
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Featured Categories */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-[#212326]">Featured Categories</h2>
            <p className="text-xs text-slate-500">Fresh groceries &amp; marketplace departments</p>
          </div>
          <Link href="/products" className="text-xs sm:text-sm font-bold text-[#004C3F] hover:underline">
            View All ({categories.length}) →
          </Link>
        </div>
        <div className="flex overflow-x-auto pb-2 sm:pb-0 sm:grid sm:grid-cols-5 md:grid-cols-7 gap-3">
          {categories.slice(0, 14).map((cat) => (
            <Link
              key={cat.id}
              href={`/categories/${cat.slug}`}
              className="group min-w-[104px] sm:min-w-0 shrink-0 bg-white border border-[#E5E7EB] hover:border-[#15803D] hover:shadow-md hover:-translate-y-0.5 rounded-2xl p-3.5 text-center transition-all flex flex-col items-center justify-center gap-2"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#F6F6F7] group-hover:bg-[#95BF47]/20 flex items-center justify-center text-2xl transition-colors">
                {cat.icon || "🛒"}
              </div>
              <span className="text-xs font-bold text-[#212326] group-hover:text-[#004C3F] line-clamp-2">
                {cat.name}
              </span>
              <span className="text-[10px] text-slate-400 line-clamp-1">{cat.nameBn}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. Today's Deals / Flash Sale */}
      {flashSaleProducts.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="bg-[#FF9900] text-[#131921] text-xs font-black px-3 py-1 rounded-full uppercase">
                  ⚡ Today&apos;s Deals
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-[#212326]">
                  {flashSale?.title || "Flash Sale"}
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {flashSale?.subtitle || "Limited-time offers across top groceries & essentials"}
              </p>
            </div>
            <div className="flex items-center gap-4">
              {flashSale && <FlashSaleCountdown endsAtIso={flashSale.endsAt.toISOString()} />}
              <Link href="/products?flashSale=true" className="text-sm font-bold text-[#004C3F] hover:underline">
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

      {/* 4. Best Sellers */}
      <ProductSection
        title="Best Sellers"
        subtitle="Most popular products loved by Bangladeshi families"
        href="/products?section=best-sellers"
        products={bestSellers}
      />

      {/* 5. Featured Seller Stores (Shopify-inspired Storefront Cards) */}
      {featuredStores.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-[#212326] flex items-center gap-2">
                <StoreIcon className="w-6 h-6 text-[#004C3F]" /> Featured Seller Stores
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Shop directly from verified Bangladeshi stores across the country
              </p>
            </div>
            <Link href="/stores" className="text-xs sm:text-sm font-bold text-[#004C3F] hover:underline">
              Explore All Shops →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {featuredStores.map((st) => (
              <div
                key={st.id}
                className="group bg-white border border-slate-200 hover:border-[#004C3F] rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-all flex flex-col"
              >
                <div className="h-24 bg-[#004C3F] relative overflow-hidden">
                  {st.bannerUrl && (
                    <img
                      src={st.bannerUrl}
                      alt={st.name}
                      className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-300"
                    />
                  )}
                </div>
                <div className="p-5 pt-0 flex-1 flex flex-col">
                  <div className="-mt-7 mb-2.5 flex items-end justify-between">
                    <img
                      src={st.logoUrl || "/images/products/dorkar-cotton-kitchen-towel-set.svg"}
                      alt={st.name}
                      className="w-14 h-14 rounded-xl border-2 border-white bg-white object-contain shadow"
                    />
                    <span className="bg-[#F6F6F7] text-[#004C3F] text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-slate-200">
                      {st._count.products} Products
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-extrabold text-base text-[#212326] truncate">{st.name}</h3>
                    {st.isVerified && <CheckCircle2 className="w-4 h-4 text-[#004C3F] shrink-0" />}
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 mt-1">
                    <span>{st.businessCategory}</span>
                    <span className="flex items-center gap-1 font-bold text-[#212326]">
                      <Star className="w-3.5 h-3.5 fill-[#FF9900] text-[#FF9900]" /> {st.rating.toFixed(1)}
                    </span>
                  </div>
                  <Link
                    href={`/store/${st.slug}`}
                    className="mt-4 w-full text-center bg-[#004C3F] hover:bg-[#003b31] text-white font-bold text-xs py-2.5 rounded-xl transition-colors"
                  >
                    Visit Store →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6. New Arrivals */}
      <ProductSection
        title="New Arrivals"
        subtitle="Freshly stocked items across DORKAR sellers"
        href="/products?sort=newest"
        products={newArrivals}
      />

      {/* 7. Grocery & Daily Essentials */}
      <ProductSection
        title="Grocery & Daily Essentials"
        subtitle="Rice, oil, atta, dal, spices & everyday household staples"
        href="/products?section=daily-essentials"
        products={dailyEssentials}
      />

      {/* Mid Promo Banner */}
      {midBanners[0] && (
        <section className="rounded-3xl overflow-hidden bg-[#232F3E] text-white p-6 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-md">
          <div className="space-y-2 max-w-xl">
            <span className="inline-block bg-[#FF9900] text-[#131921] text-xs font-black px-3 py-1 rounded-full">
              {midBanners[0].titleBn || "Special Offer"}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black">{midBanners[0].title}</h2>
            <p className="text-sm text-slate-300">{midBanners[0].subtitle}</p>
          </div>
          <Link
            href={midBanners[0].ctaLink}
            className="bg-[#FF9900] hover:bg-[#e68a00] text-[#131921] font-black px-6 py-3 rounded-xl text-sm shadow transition-colors shrink-0"
          >
            {midBanners[0].ctaText} →
          </Link>
        </section>
      )}

      {/* 8. Fashion & Lifestyle */}
      <ProductSection
        title="Fashion & Lifestyle"
        subtitle="Home textiles, beauty, personal care & kitchenware"
        href="/categories/fashion-lifestyle"
        products={fashionLifestyle}
      />

      {/* 9. Electronics */}
      <ProductSection
        title="Electronics & Appliances"
        subtitle="Kitchen appliances, stationery & everyday tech"
        href="/categories/electronics"
        products={electronics}
      />

      {/* 10. Trending Products */}
      <ProductSection
        title="Trending Products"
        subtitle="Fast-moving deals across DORKAR today"
        href="/products?section=trending"
        products={trending}
        accent="orange"
      />

      {/* 11. Shopify-Style Free Store Promotion */}
      <section className="bg-[#004C3F] text-white rounded-3xl p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-8 shadow-lg border border-[#95BF47]/30">
        <div className="space-y-3 max-w-2xl">
          <span className="inline-block bg-[#95BF47] text-[#131921] text-xs font-black px-3 py-1 rounded-full uppercase tracking-wider">
            Start Selling on Dorkar
          </span>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
            Your Business. Your Store. Your Dorkar.
          </h2>
          <p className="text-sm sm:text-base text-emerald-100 leading-relaxed">
            Create your own free online shop, upload products, and start selling across Bangladesh.
          </p>
        </div>
        <Link
          href="/sell"
          className="bg-[#FF9900] hover:bg-[#e68a00] text-[#131921] font-black px-8 py-4 rounded-xl text-sm shadow-lg transition-colors shrink-0"
        >
          Open Your Free Store →
        </Link>
      </section>

      {/* 12. Customer Reviews */}
      {latestReviews.length > 0 && (
        <section className="space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-xl sm:text-2xl font-black text-[#212326]">Verified Customer Reviews</h2>
            <p className="text-xs sm:text-sm text-slate-500">What shoppers across Bangladesh say about DORKAR</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {latestReviews.map((rev) => (
              <div key={rev.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2 shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="text-[#FF9900] text-sm font-bold">{"★".repeat(rev.rating)}</div>
                  <Quote className="w-4 h-4 text-slate-300" />
                </div>
                {rev.title && <div className="font-bold text-sm text-[#212326]">{rev.title}</div>}
                <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">{rev.comment}</p>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                  <span className="font-bold text-[#212326]">{rev.user.name}</span>
                  <Link href={`/products/${rev.product.slug}`} className="text-[#004C3F] font-semibold hover:underline truncate max-w-[150px]">
                    {rev.product.name}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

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
