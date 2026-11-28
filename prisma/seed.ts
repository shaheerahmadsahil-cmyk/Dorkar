import { PrismaClient, Role, DiscountType, PaymentMethod, PaymentStatus, OrderStatus, BannerPlacement, StoreStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

function ensureDir(dirPath: string) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function createProductSvg(title: string, category: string, color1: string, color2: string, emoji: string): string {
  const safeTitle = title.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const safeCat = category.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${color1}" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="${color2}" stop-opacity="0.24"/>
    </linearGradient>
    <linearGradient id="badge" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${color1}"/>
      <stop offset="100%" stop-color="${color2}"/>
    </linearGradient>
  </defs>
  <rect width="600" height="600" rx="32" fill="#ffffff"/>
  <rect x="20" y="20" width="560" height="560" rx="28" fill="url(#bg)"/>
  <circle cx="300" cy="240" r="125" fill="#ffffff" opacity="0.9"/>
  <text x="300" y="275" font-size="112" text-anchor="middle" font-family="Segoe UI Emoji, Apple Color Emoji, sans-serif">${emoji}</text>
  <rect x="150" y="405" width="300" height="34" rx="17" fill="url(#badge)"/>
  <text x="300" y="427" font-size="15" font-weight="700" fill="#ffffff" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif">${safeCat.toUpperCase()}</text>
  <text x="300" y="485" font-size="23" font-weight="700" fill="#111827" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif">${safeTitle.slice(0, 28)}</text>
  <text x="300" y="520" font-size="15" font-weight="600" fill="#059669" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif">দরকার • DORKAR SUPERSTORE</text>
</svg>`;
}

function createBannerSvg(title: string, subtitle: string, bgStart: string, bgEnd: string, accent: string): string {
  const safeTitle = title.replace(/&/g, "&amp;");
  const safeSub = subtitle.replace(/&/g, "&amp;");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="460" viewBox="0 0 1280 460">
  <defs>
    <linearGradient id="heroBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bgStart}"/>
      <stop offset="100%" stop-color="${bgEnd}"/>
    </linearGradient>
  </defs>
  <rect width="1280" height="460" rx="24" fill="url(#heroBg)"/>
  <circle cx="1080" cy="90" r="190" fill="${accent}" opacity="0.16"/>
  <circle cx="1160" cy="360" r="140" fill="#ffffff" opacity="0.08"/>
  <circle cx="940" cy="310" r="95" fill="${accent}" opacity="0.2"/>
  <text x="80" y="130" font-size="18" font-weight="700" fill="${accent}" font-family="system-ui, sans-serif" letter-spacing="2">DORKAR • দরকার SUPERSTORE</text>
  <text x="80" y="210" font-size="52" font-weight="800" fill="#ffffff" font-family="system-ui, sans-serif">${safeTitle}</text>
  <text x="80" y="268" font-size="24" font-weight="500" fill="#e5e7eb" font-family="system-ui, sans-serif">${safeSub}</text>
</svg>`;
}

async function main() {
  console.log("Seeding DORKAR (দরকার) database...");

  const prodImgDir = path.join(process.cwd(), "public", "images", "products");
  const bannerImgDir = path.join(process.cwd(), "public", "images", "banners");
  ensureDir(prodImgDir);
  ensureDir(bannerImgDir);

  // 1. Users
  const adminPasswordHash = await bcrypt.hash("Admin@1234", 10);
  const customerPasswordHash = await bcrypt.hash("Customer@1234", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@dorkar.com.bd" },
    update: {},
    create: {
      name: "DORKAR Admin",
      email: "admin@dorkar.com.bd",
      phone: "01700000001",
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
      isVerified: true,
    },
  });

  const customer = await prisma.user.upsert({
    where: { email: "customer@dorkar.com.bd" },
    update: {},
    create: {
      name: "Rahim Uddin",
      email: "customer@dorkar.com.bd",
      phone: "01711223344",
      passwordHash: customerPasswordHash,
      role: Role.CUSTOMER,
      isVerified: true,
    },
  });

  const sellerPasswordHash = await bcrypt.hash("Seller@1234", 10);
  const sellerUser = await prisma.user.upsert({
    where: { email: "seller@dorkar.com.bd" },
    update: {},
    create: {
      name: "Sahil Ahmad",
      email: "seller@dorkar.com.bd",
      phone: "01799887766",
      passwordHash: sellerPasswordHash,
      role: Role.SELLER,
      isVerified: true,
    },
  });

  const sahilStore = await prisma.store.upsert({
    where: { slug: "sahil-fashion" },
    update: { status: StoreStatus.APPROVED, isVerified: true, isFeatured: true },
    create: {
      ownerId: sellerUser.id,
      name: "Sahil Fashion & Lifestyle",
      slug: "sahil-fashion",
      description: "Quality Bangladeshi fashion, home textiles, and everyday lifestyle essentials.",
      logoUrl: "/images/products/dorkar-cotton-kitchen-towel-set.svg",
      bannerUrl: "/images/banners/hero-fresh-grocery.svg",
      address: "House 12, Road 4, Dhanmondi",
      district: "Dhaka",
      city: "Dhaka",
      area: "Dhanmondi",
      phone: "01799887766",
      email: "seller@dorkar.com.bd",
      businessCategory: "Fashion & Lifestyle",
      policies: "7-day easy return on unused items.",
      status: StoreStatus.APPROVED,
      isVerified: true,
      isFeatured: true,
      rating: 4.9,
      reviewCount: 14,
    },
  });

  const officialStore = await prisma.store.upsert({
    where: { slug: "dorkar-official" },
    update: { status: StoreStatus.APPROVED, isVerified: true, isFeatured: true },
    create: {
      ownerId: admin.id,
      name: "DORKAR Official Superstore",
      slug: "dorkar-official",
      description: "Official flagship superstore for fresh groceries, fish, meat, dairy & household staples.",
      logoUrl: "/images/products/aci-pure-miniket-rice-5kg.svg",
      bannerUrl: "/images/banners/hero-flash-deals.svg",
      address: "House 18, Road 27, Dhanmondi",
      district: "Dhaka",
      city: "Dhaka",
      area: "Dhanmondi",
      phone: "09612345678",
      email: "support@dorkar.com.bd",
      businessCategory: "Grocery & Daily Needs",
      policies: "100% authentic & fresh guarantee.",
      status: StoreStatus.APPROVED,
      isVerified: true,
      isFeatured: true,
      rating: 4.9,
      reviewCount: 58,
    },
  });

  // Saved addresses for demo customer
  const existingAddr = await prisma.address.findFirst({ where: { userId: customer.id } });
  if (!existingAddr) {
    await prisma.address.createMany({
      data: [
        {
          userId: customer.id,
          label: "Home",
          recipientName: "Rahim Uddin",
          phone: "01711223344",
          district: "Dhaka",
          city: "Dhaka",
          area: "Dhanmondi",
          streetAddress: "House 24, Road 9/A, Dhanmondi R/A",
          isDefault: true,
        },
        {
          userId: customer.id,
          label: "Office",
          recipientName: "Rahim Uddin",
          phone: "01711223344",
          district: "Dhaka",
          city: "Dhaka",
          area: "Banani",
          streetAddress: "Level 5, House 42, Road 11, Banani",
          isDefault: false,
        },
      ],
    });
  }

  // 2. Categories (21 top-level + subcategories)
  const categoryDefs = [
    { name: "Grocery & Food", nameBn: "মুদি ও খাদ্যসামগ্রী", slug: "grocery-food", icon: "🛒", isFeatured: true, subs: [
      { name: "Breakfast & Cereals", nameBn: "সকালের নাস্তা", slug: "breakfast-cereals" },
      { name: "Noodles & Pasta", nameBn: "নুডুলস ও পাস্তা", slug: "noodles-pasta" },
      { name: "Sauces & Pickles", nameBn: "সস ও আচার", slug: "sauces-pickles" },
    ]},
    { name: "Fruits & Vegetables", nameBn: "ফল ও শাকসবজি", slug: "fruits-vegetables", icon: "🥬", isFeatured: true, subs: [
      { name: "Fresh Vegetables", nameBn: "তাজা শাকসবজি", slug: "fresh-vegetables" },
      { name: "Fresh Fruits", nameBn: "তাজা ফলমূল", slug: "fresh-fruits" },
    ]},
    { name: "Fish & Meat", nameBn: "মাছ ও মাংস", slug: "fish-meat", icon: "🐟", isFeatured: true, subs: [
      { name: "Freshwater Fish", nameBn: "দেশি মাছ", slug: "freshwater-fish" },
      { name: "Beef & Mutton", nameBn: "গরু ও খাসির মাংস", slug: "beef-mutton" },
      { name: "Chicken & Poultry", nameBn: "মুরগি ও হাঁস", slug: "chicken-poultry" },
    ]},
    { name: "Rice, Dal & Pulses", nameBn: "চাল, ডাল ও শস্য", slug: "rice-dal-pulses", icon: "🌾", isFeatured: true, subs: [
      { name: "Miniket & Nazirshail Rice", nameBn: "মিনিকেট ও নাজিরশাইল চাল", slug: "premium-rice" },
      { name: "Aromatic Polao Rice", nameBn: "পোলাও চাল", slug: "polao-rice" },
      { name: "Lentils & Dal", nameBn: "মসুর ও মুগ ডাল", slug: "lentils-dal" },
    ]},
    { name: "Oil & Ghee", nameBn: "তেল ও ঘি", slug: "oil-ghee", icon: "🫙", isFeatured: true, subs: [
      { name: "Soybean & Sunflower Oil", nameBn: "সয়াবিন ও সানফ্লাওয়ার তেল", slug: "cooking-oil" },
      { name: "Mustard Oil & Ghee", nameBn: "সরিষার তেল ও ঘি", slug: "mustard-oil-ghee" },
    ]},
    { name: "Atta, Flour & Sugar", nameBn: "আটা, ময়দা ও চিনি", slug: "atta-flour-sugar", icon: "🥣", isFeatured: true, subs: [
      { name: "Atta & Maida", nameBn: "আটা ও ময়দা", slug: "atta-maida" },
      { name: "Sugar & Salt", nameBn: "চিনি ও লবণ", slug: "sugar-salt" },
    ]},
    { name: "Spices & Masala", nameBn: "মসলা ও গুঁড়া", slug: "spices-masala", icon: "🌶️", isFeatured: true, subs: [
      { name: "Whole Spices", nameBn: "গোটা মসলা", slug: "whole-spices" },
      { name: "Powder & Ready Mix", nameBn: "গুঁড়া ও রেডি মিক্স", slug: "powder-masala" },
    ]},
    { name: "Milk, Dairy & Eggs", nameBn: "দুধ, ডেইরি ও ডিম", slug: "milk-dairy-eggs", icon: "🥛", isFeatured: true, subs: [
      { name: "Liquid & Powder Milk", nameBn: "তরল ও গুঁড়া দুধ", slug: "milk-products" },
      { name: "Eggs, Butter & Cheese", nameBn: "ডিম, বাটার ও পনির", slug: "eggs-butter-cheese" },
    ]},
    { name: "Bakery & Biscuits", nameBn: "বেকারি ও বিস্কুট", slug: "bakery-biscuits", icon: "🥐", isFeatured: false, subs: [
      { name: "Breads & Buns", nameBn: "পাউরুটি ও বান", slug: "breads-buns" },
      { name: "Biscuits & Cookies", nameBn: "বিস্কুট ও কুকিজ", slug: "biscuits-cookies" },
    ]},
    { name: "Snacks & Chocolates", nameBn: "স্ন্যাকস ও চকলেট", slug: "snacks-chocolates", icon: "🍫", isFeatured: true, subs: [
      { name: "Chips & Chanachur", nameBn: "চিপস ও চানাচুর", slug: "chips-chanachur" },
      { name: "Chocolates & Candies", nameBn: "চকলেট ও ক্যান্ডি", slug: "chocolates-candies" },
    ]},
    { name: "Drinks & Beverages", nameBn: "পানীয় ও বেভারেজ", slug: "drinks-beverages", icon: "🧃", isFeatured: true, subs: [
      { name: "Tea & Coffee", nameBn: "চা ও কফি", slug: "tea-coffee" },
      { name: "Juices & Soft Drinks", nameBn: "জুস ও কোমল পানীয়", slug: "juices-soft-drinks" },
    ]},
    { name: "Frozen Food", nameBn: "ফ্রোজেন ফুড", slug: "frozen-food", icon: "🧊", isFeatured: false, subs: [
      { name: "Paratha & Nuggets", nameBn: "পরোটা ও নাগেটস", slug: "paratha-nuggets" },
    ]},
    { name: "Baby Food & Care", nameBn: "বেবি ফুড ও কেয়ার", slug: "baby-food-care", icon: "🍼", isFeatured: true, subs: [
      { name: "Diapers & Wipes", nameBn: "ডায়াপার ও ওয়াইপস", slug: "diapers-wipes" },
      { name: "Baby Formula & Cereal", nameBn: "বেবি ফর্মুলা ও সিরিয়াল", slug: "baby-formula" },
    ]},
    { name: "Health & Beauty", nameBn: "স্বাস্থ্য ও সৌন্দর্য", slug: "health-beauty", icon: "✨", isFeatured: true, subs: [
      { name: "Skincare & Serums", nameBn: "স্কিনকেয়ার", slug: "skincare" },
      { name: "Vitamins & Wellness", nameBn: "ভিটামিন ও ওয়েলনেস", slug: "vitamins-wellness" },
    ]},
    { name: "Personal Care", nameBn: "পার্সোনাল কেয়ার", slug: "personal-care", icon: "🧴", isFeatured: true, subs: [
      { name: "Soap, Shampoo & Oral", nameBn: "সাবান, শ্যাম্পু ও টুথপেস্ট", slug: "bath-oral-care" },
    ]},
    { name: "Home & Kitchen", nameBn: "হোম ও কিচেন", slug: "home-kitchen", icon: "🍳", isFeatured: false, subs: [
      { name: "Cookware & Storage", nameBn: "রান্নার সামগ্রী", slug: "cookware-storage" },
    ]},
    { name: "Cleaning Supplies", nameBn: "পরিষ্কার-পরিচ্ছন্নতা", slug: "cleaning-supplies", icon: "🧹", isFeatured: true, subs: [
      { name: "Detergent & Dishwash", nameBn: "ডিটারজেন্ট ও ডিশওয়াশ", slug: "detergent-dishwash" },
      { name: "Floor & Toilet Cleaners", nameBn: "ফ্লোর ও টয়লেট ক্লিনার", slug: "floor-cleaners" },
    ]},
    { name: "Electronics", nameBn: "ইলেকট্রনিক্স", slug: "electronics", icon: "🔌", isFeatured: true, subs: [
      { name: "Kitchen Appliances", nameBn: "কিচেন অ্যাপ্লায়েন্স", slug: "kitchen-appliances" },
      { name: "Mobile & Accessories", nameBn: "মোবাইল এক্সেসরিজ", slug: "mobile-accessories" },
    ]},
    { name: "Fashion & Lifestyle", nameBn: "ফ্যাশন ও লাইফস্টাইল", slug: "fashion-lifestyle", icon: "👕", isFeatured: false, subs: [
      { name: "Everyday Essentials", nameBn: "নিত্যপ্রয়োজনীয় ফ্যাশন", slug: "everyday-fashion" },
    ]},
    { name: "Pet Care", nameBn: "পেট কেয়ার", slug: "pet-care", icon: "🐾", isFeatured: false, subs: [
      { name: "Cat & Dog Food", nameBn: "ক্যাট ও ডগ ফুড", slug: "cat-dog-food" },
    ]},
    { name: "Stationery", nameBn: "স্টেশনারি", slug: "stationery", icon: "✏️", isFeatured: false, subs: [
      { name: "Office & School Supplies", nameBn: "অফিস ও স্কুল সামগ্রী", slug: "office-school-supplies" },
    ]},
  ];

  const categoryMap: Record<string, string> = {};
  for (let i = 0; i < categoryDefs.length; i++) {
    const cat = categoryDefs[i];
    const parent = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, nameBn: cat.nameBn, icon: cat.icon, sortOrder: i + 1, isFeatured: cat.isFeatured },
      create: {
        name: cat.name,
        nameBn: cat.nameBn,
        slug: cat.slug,
        icon: cat.icon,
        sortOrder: i + 1,
        isFeatured: cat.isFeatured,
        isActive: true,
      },
    });
    categoryMap[cat.slug] = parent.id;

    for (let j = 0; j < cat.subs.length; j++) {
      const sub = cat.subs[j];
      const subRec = await prisma.category.upsert({
        where: { slug: sub.slug },
        update: { name: sub.name, nameBn: sub.nameBn, parentId: parent.id },
        create: {
          name: sub.name,
          nameBn: sub.nameBn,
          slug: sub.slug,
          parentId: parent.id,
          sortOrder: j + 1,
          isActive: true,
        },
      });
      categoryMap[sub.slug] = subRec.id;
    }
  }

  // 3. Brands
  const brandNames = [
    { name: "ACI Pure", slug: "aci-pure", isFeatured: true },
    { name: "Pran", slug: "pran", isFeatured: true },
    { name: "Rupchanda", slug: "rupchanda", isFeatured: true },
    { name: "Teer", slug: "teer", isFeatured: true },
    { name: "Aarong Dairy", slug: "aarong-dairy", isFeatured: true },
    { name: "Radhuni", slug: "radhuni", isFeatured: true },
    { name: "Fresh", slug: "fresh", isFeatured: true },
    { name: "Ispahani", slug: "ispahani", isFeatured: true },
    { name: "Nestle", slug: "nestle", isFeatured: true },
    { name: "Unilever", slug: "unilever", isFeatured: true },
    { name: "Reckitt", slug: "reckitt", isFeatured: false },
    { name: "Kazi Farms", slug: "kazi-farms", isFeatured: true },
    { name: "Olympic", slug: "olympic", isFeatured: false },
    { name: "Walton", slug: "walton", isFeatured: true },
    { name: "DORKAR Fresh", slug: "dorkar-fresh", isFeatured: true },
  ];

  const brandMap: Record<string, string> = {};
  for (const b of brandNames) {
    const rec = await prisma.brand.upsert({
      where: { slug: b.slug },
      update: { name: b.name, isFeatured: b.isFeatured },
      create: b,
    });
    brandMap[b.slug] = rec.id;
  }

  // 4. Products (spanning all 21 categories & homepage sections)
  type SeedProduct = {
    name: string;
    nameBn: string;
    slug: string;
    sku: string;
    categorySlug: string;
    brandSlug: string;
    regularPrice: number;
    discountPrice?: number;
    stock: number;
    unit: string;
    emoji: string;
    color1: string;
    color2: string;
    badges: string[];
    flags: Partial<{
      isFeatured: boolean;
      isTrending: boolean;
      isNewArrival: boolean;
      isBestSeller: boolean;
      isDailyEssential: boolean;
      isFlashSale: boolean;
    }>;
    specs: Record<string, string>;
    description: string;
    rating: number;
    reviewCount: number;
    soldCount: number;
  };

  const productsData: SeedProduct[] = [
    {
      name: "ACI Pure Miniket Rice",
      nameBn: "এসিআই পিওর মিনিকেট চাল",
      slug: "aci-pure-miniket-rice-5kg",
      sku: "DRK-RICE-001",
      categorySlug: "rice-dal-pulses",
      brandSlug: "aci-pure",
      regularPrice: 440,
      discountPrice: 395,
      stock: 120,
      unit: "5 kg",
      emoji: "🌾",
      color1: "#059669",
      color2: "#10b981",
      badges: ["Best Seller", "Sale"],
      flags: { isBestSeller: true, isDailyEssential: true, isFeatured: true, isFlashSale: true },
      specs: { Weight: "5 kg", Origin: "Dinajpur, Bangladesh", Type: "Sortex Cleaned Miniket" },
      description: "Premium sortex-cleaned Miniket rice, aged for fluffy texture and natural aroma for everyday Bangladeshi meals.",
      rating: 4.8,
      reviewCount: 42,
      soldCount: 380,
    },
    {
      name: "Rupchanda Fortified Soybean Oil",
      nameBn: "রূপচাঁদা সয়াবিন তেল",
      slug: "rupchanda-soybean-oil-5l",
      sku: "DRK-OIL-002",
      categorySlug: "oil-ghee",
      brandSlug: "rupchanda",
      regularPrice: 895,
      discountPrice: 845,
      stock: 85,
      unit: "5 Litre",
      emoji: "🫙",
      color1: "#f59e0b",
      color2: "#ea580c",
      badges: ["Best Seller", "Sale"],
      flags: { isBestSeller: true, isDailyEssential: true, isFlashSale: true },
      specs: { Volume: "5 Litre", Vitamin: "Vitamin A & D Fortified", Packaging: "Food-grade PET Jar" },
      description: "Bangladesh's trusted cholesterol-free fortified soybean oil for healthy family cooking.",
      rating: 4.9,
      reviewCount: 65,
      soldCount: 510,
    },
    {
      name: "Teer Whole Wheat Atta",
      nameBn: "তীর হোল হুইট আটা",
      slug: "teer-atta-2kg",
      sku: "DRK-FLR-003",
      categorySlug: "atta-flour-sugar",
      brandSlug: "teer",
      regularPrice: 135,
      discountPrice: 118,
      stock: 150,
      unit: "2 kg",
      emoji: "🥣",
      color1: "#d97706",
      color2: "#f59e0b",
      badges: ["Daily Essential"],
      flags: { isDailyEssential: true, isBestSeller: true },
      specs: { Weight: "2 kg", Grain: "100% Whole Wheat", ShelfLife: "6 Months" },
      description: "Soft, fiber-rich whole wheat atta milled hygienically for soft rotis and parathas.",
      rating: 4.7,
      reviewCount: 28,
      soldCount: 240,
    },
    {
      name: "Aarong Dairy Pasteurized Liquid Milk",
      nameBn: "আড়ং ডেইরি তরল দুধ",
      slug: "aarong-dairy-liquid-milk-1l",
      sku: "DRK-DRY-004",
      categorySlug: "milk-dairy-eggs",
      brandSlug: "aarong-dairy",
      regularPrice: 100,
      discountPrice: 95,
      stock: 90,
      unit: "1 Litre",
      emoji: "🥛",
      color1: "#0284c7",
      color2: "#059669",
      badges: ["Fresh", "Best Seller"],
      flags: { isDailyEssential: true, isBestSeller: true, isTrending: true },
      specs: { Volume: "1 Litre", Storage: "Keep Refrigerated at 4°C", Fat: "3.5% Minimum" },
      description: "Farm-fresh pasteurized cow milk sourced from rural dairy farmers across Bangladesh.",
      rating: 4.8,
      reviewCount: 53,
      soldCount: 410,
    },
    {
      name: "Kazi Farms Organic Brown Eggs",
      nameBn: "কাজী ফার্মস অর্গানিক ডিম",
      slug: "kazi-farms-brown-eggs-12pcs",
      sku: "DRK-EGG-005",
      categorySlug: "milk-dairy-eggs",
      brandSlug: "kazi-farms",
      regularPrice: 175,
      discountPrice: 159,
      stock: 70,
      unit: "12 pcs",
      emoji: "🥚",
      color1: "#ea580c",
      color2: "#f59e0b",
      badges: ["Sale", "Daily Essential"],
      flags: { isDailyEssential: true, isFlashSale: true },
      specs: { Quantity: "12 Pieces", Type: "Antibiotic-Free Brown Eggs", Packing: "Protective Pulp Carton" },
      description: "Fresh, hygienically packed brown eggs rich in protein and omega nutrients.",
      rating: 4.7,
      reviewCount: 31,
      soldCount: 295,
    },
    {
      name: "DORKAR Fresh Deshi Red Tomatoes",
      nameBn: "দেশি লাল টমেটো",
      slug: "fresh-deshi-red-tomatoes-1kg",
      sku: "DRK-VEG-006",
      categorySlug: "fruits-vegetables",
      brandSlug: "dorkar-fresh",
      regularPrice: 80,
      discountPrice: 65,
      stock: 110,
      unit: "1 kg",
      emoji: "🍅",
      color1: "#ef4444",
      color2: "#f97316",
      badges: ["Fresh", "Sale"],
      flags: { isDailyEssential: true, isTrending: true, isFlashSale: true },
      specs: { Weight: "1 kg", Origin: "Bogura, Bangladesh", Harvest: "Same-day farm harvest" },
      description: "Juicy, vine-ripened red tomatoes handpicked daily for salads and curries.",
      rating: 4.6,
      reviewCount: 19,
      soldCount: 185,
    },
    {
      name: "DORKAR Fresh Sagar Banana (Shobri)",
      nameBn: "তাজা শবরি কলা",
      slug: "fresh-shobri-banana-12pcs",
      sku: "DRK-FRT-007",
      categorySlug: "fruits-vegetables",
      brandSlug: "dorkar-fresh",
      regularPrice: 140,
      discountPrice: 120,
      stock: 60,
      unit: "12 pcs",
      emoji: "🍌",
      color1: "#eab308",
      color2: "#16a34a",
      badges: ["Fresh"],
      flags: { isDailyEssential: true, isNewArrival: true },
      specs: { Quantity: "1 Dozen (12 pcs)", Ripening: "100% Carbide-Free Natural" },
      description: "Naturally ripened sweet Shobri bananas delivered fresh from Tangail.",
      rating: 4.8,
      reviewCount: 24,
      soldCount: 160,
    },
    {
      name: "Padma Hilsa Fish (Cleaned & Cut)",
      nameBn: "পদ্মার ইলিশ মাছ (কাটা ও পরিষ্কার)",
      slug: "padma-hilsa-fish-1kg",
      sku: "DRK-FSH-008",
      categorySlug: "fish-meat",
      brandSlug: "dorkar-fresh",
      regularPrice: 1650,
      discountPrice: 1490,
      stock: 25,
      unit: "1 kg",
      emoji: "🐟",
      color1: "#0ea5e9",
      color2: "#059669",
      badges: ["Best Seller", "Sale"],
      flags: { isFeatured: true, isTrending: true, isFlashSale: true },
      specs: { Weight: "1 kg (Gross)", Processing: "Descaled & Steaks Cut", ColdChain: "Chilled 0-4°C" },
      description: "Authentic silvery Padma Hilsa, hygienically cleaned and cut into ready-to-cook steaks.",
      rating: 4.9,
      reviewCount: 37,
      soldCount: 142,
    },
    {
      name: "Premium Deshi Beef Bone-In",
      nameBn: "দেশি গরুর মাংস (হাড়সহ)",
      slug: "premium-deshi-beef-1kg",
      sku: "DRK-MET-009",
      categorySlug: "fish-meat",
      brandSlug: "dorkar-fresh",
      regularPrice: 780,
      discountPrice: 745,
      stock: 40,
      unit: "1 kg",
      emoji: "🥩",
      color1: "#dc2626",
      color2: "#991b1b",
      badges: ["Halal", "Daily Essential"],
      flags: { isBestSeller: true, isDailyEssential: true },
      specs: { Weight: "1 kg", Certification: "100% Halal Hand-Slaughtered", Cut: "Curry Cut" },
      description: "Fresh halal deshi beef curry cut, chilled and vacuum-sealed for maximum freshness.",
      rating: 4.8,
      reviewCount: 44,
      soldCount: 230,
    },
    {
      name: "Radhuni Pure Turmeric Powder",
      nameBn: "রাঁধুনি খাঁটি হলুদের গুঁড়া",
      slug: "radhuni-turmeric-powder-200g",
      sku: "DRK-SPC-010",
      categorySlug: "spices-masala",
      brandSlug: "radhuni",
      regularPrice: 110,
      discountPrice: 98,
      stock: 200,
      unit: "200 g",
      emoji: "🌶️",
      color1: "#f59e0b",
      color2: "#b45309",
      badges: ["Daily Essential"],
      flags: { isDailyEssential: true, isBestSeller: true },
      specs: { Weight: "200 g", Purity: "100% Pure Curcuma Longa", Packaging: "Aroma-lock Pouch" },
      description: "Vibrant, aromatic pure turmeric powder with no artificial colors or preservatives.",
      rating: 4.8,
      reviewCount: 39,
      soldCount: 310,
    },
    {
      name: "Ispahani Mirzapore Best Leaf Tea",
      nameBn: "ইস্পাহানি মির্জাপুর চা পাতা",
      slug: "ispahani-mirzapore-tea-400g",
      sku: "DRK-BEV-011",
      categorySlug: "drinks-beverages",
      brandSlug: "ispahani",
      regularPrice: 230,
      discountPrice: 210,
      stock: 140,
      unit: "400 g",
      emoji: "🍵",
      color1: "#059669",
      color2: "#065f46",
      badges: ["Best Seller"],
      flags: { isBestSeller: true, isTrending: true },
      specs: { Weight: "400 g", Origin: "Sylhet & Chattogram Tea Gardens", Blend: "Strong CTC Leaf" },
      description: "Bangladesh's favorite rich, brisk, and full-bodied black tea blend.",
      rating: 4.9,
      reviewCount: 72,
      soldCount: 490,
    },
    {
      name: "Pran Mango Fruit Drink (1L)",
      nameBn: "প্রাণ ম্যাঙ্গো জুস ১ লিটার",
      slug: "pran-mango-drink-1l",
      sku: "DRK-BEV-012",
      categorySlug: "drinks-beverages",
      brandSlug: "pran",
      regularPrice: 120,
      discountPrice: 105,
      stock: 95,
      unit: "1 Litre",
      emoji: "🧃",
      color1: "#f97316",
      color2: "#eab308",
      badges: ["Sale"],
      flags: { isTrending: true, isNewArrival: true },
      specs: { Volume: "1 Litre", Flavor: "Fazli Mango", Pack: "Tetra Pak" },
      description: "Delicious ready-to-drink mango juice made from ripe Bangladeshi mangoes.",
      rating: 4.6,
      reviewCount: 22,
      soldCount: 205,
    },
    {
      name: "Olympic Energy Plus Biscuit",
      nameBn: "অলিম্পিক এনার্জি প্লাস বিস্কুট",
      slug: "olympic-energy-plus-biscuit",
      sku: "DRK-BAK-013",
      categorySlug: "bakery-biscuits",
      brandSlug: "olympic",
      regularPrice: 35,
      discountPrice: 30,
      stock: 250,
      unit: "150 g",
      emoji: "🍪",
      color1: "#d97706",
      color2: "#92400e",
      badges: ["Best Seller"],
      flags: { isDailyEssential: true, isBestSeller: true },
      specs: { Weight: "150 g", Flavor: "Classic Glucose Milk" },
      description: "Crispy golden glucose biscuits enriched with milk and vitamins for tea-time.",
      rating: 4.7,
      reviewCount: 45,
      soldCount: 620,
    },
    {
      name: "Nestle KitKat 4-Finger Chocolate",
      nameBn: "নেসলে কিটক্যাট চকলেট",
      slug: "nestle-kitkat-4-finger",
      sku: "DRK-SNK-014",
      categorySlug: "snacks-chocolates",
      brandSlug: "nestle",
      regularPrice: 85,
      discountPrice: 75,
      stock: 130,
      unit: "41.5 g",
      emoji: "🍫",
      color1: "#dc2626",
      color2: "#ea580c",
      badges: ["Trending", "Sale"],
      flags: { isTrending: true, isFlashSale: true },
      specs: { Weight: "41.5 g", Type: "Crisp Wafer in Milk Chocolate" },
      description: "Have a break with classic crispy wafer fingers covered in smooth milk chocolate.",
      rating: 4.8,
      reviewCount: 33,
      soldCount: 270,
    },
    {
      name: "Kazi Farms Kitchen Chicken Nuggets",
      nameBn: "কাজী ফার্মস চিকেন নাগেটস",
      slug: "kazi-farms-chicken-nuggets-500g",
      sku: "DRK-FRZ-015",
      categorySlug: "frozen-food",
      brandSlug: "kazi-farms",
      regularPrice: 340,
      discountPrice: 299,
      stock: 55,
      unit: "500 g",
      emoji: "🍗",
      color1: "#f97316",
      color2: "#dc2626",
      badges: ["Sale", "New"],
      flags: { isNewArrival: true, isTrending: true },
      specs: { Weight: "500 g", Storage: "Keep Frozen at -18°C", Halal: "100% Halal" },
      description: "Crispy golden-coated tender chicken nuggets, ready to fry or air-fry in 4 minutes.",
      rating: 4.7,
      reviewCount: 26,
      soldCount: 155,
    },
    {
      name: "Nestle Cerelac Wheat & Milk Stage 1",
      nameBn: "নেসলে সেরেলাক বেবি ফুড",
      slug: "nestle-cerelac-wheat-milk-400g",
      sku: "DRK-BBY-016",
      categorySlug: "baby-food-care",
      brandSlug: "nestle",
      regularPrice: 520,
      discountPrice: 485,
      stock: 48,
      unit: "400 g",
      emoji: "🍼",
      color1: "#3b82f6",
      color2: "#06b6d4",
      badges: ["Best Seller"],
      flags: { isFeatured: true, isBestSeller: true },
      specs: { Weight: "400 g", AgeGroup: "6+ Months", Nutrients: "Iron+, Vitamin C & Probiotics" },
      description: "Nutritious infant cereal with wheat and milk, fortified with essential vitamins and iron.",
      rating: 4.9,
      reviewCount: 41,
      soldCount: 190,
    },
    {
      name: "Fresh Baby Diaper Pants (Large - 42 pcs)",
      nameBn: "ফ্রেশ বেবি ডায়াপার প্যান্টস (L)",
      slug: "fresh-baby-diaper-pants-l-42",
      sku: "DRK-BBY-017",
      categorySlug: "baby-food-care",
      brandSlug: "fresh",
      regularPrice: 980,
      discountPrice: 840,
      stock: 36,
      unit: "42 pcs",
      emoji: "👶",
      color1: "#06b6d4",
      color2: "#059669",
      badges: ["Sale", "Flash Deal"],
      flags: { isFlashSale: true, isTrending: true },
      specs: { Size: "Large (9-14 kg)", Count: "42 Pants", Absorption: "Up to 12 Hours Dryness" },
      description: "Ultra-soft breathable baby diaper pants with leak-lock channels for overnight comfort.",
      rating: 4.7,
      reviewCount: 29,
      soldCount: 135,
    },
    {
      name: "Unilever Dove Nourishing Body Wash",
      nameBn: "ডাভ নারিশিং বডি ওয়াশ",
      slug: "dove-nourishing-body-wash-500ml",
      sku: "DRK-HBT-018",
      categorySlug: "health-beauty",
      brandSlug: "unilever",
      regularPrice: 650,
      discountPrice: 560,
      stock: 64,
      unit: "500 ml",
      emoji: "✨",
      color1: "#0ea5e9",
      color2: "#6366f1",
      badges: ["New", "Sale"],
      flags: { isNewArrival: true, isFeatured: true },
      specs: { Volume: "500 ml", SkinType: "All Skin Types", Formula: "Sulfate-Free Moisture" },
      description: "Gentle moisturizing body wash with NutriumMoisture for softer, smoother skin.",
      rating: 4.8,
      reviewCount: 34,
      soldCount: 145,
    },
    {
      name: "Unilever Sunsilk Black Shine Shampoo",
      nameBn: "সানসিল্ক ব্ল্যাক শাইন শ্যাম্পু",
      slug: "sunsilk-black-shine-shampoo-340ml",
      sku: "DRK-PRC-019",
      categorySlug: "personal-care",
      brandSlug: "unilever",
      regularPrice: 380,
      discountPrice: 335,
      stock: 92,
      unit: "340 ml",
      emoji: "🧴",
      color1: "#6366f1",
      color2: "#059669",
      badges: ["Best Seller"],
      flags: { isBestSeller: true, isDailyEssential: true },
      specs: { Volume: "340 ml", KeyIngredient: "Amla Pearl Complex" },
      description: "Nourishing shampoo enriched with Amla Pearl Complex for long-lasting natural shine.",
      rating: 4.7,
      reviewCount: 48,
      soldCount: 280,
    },
    {
      name: "Reckitt Harpic Power Plus Toilet Cleaner",
      nameBn: "হারপিক পাওয়ার প্লাস টয়লেট ক্লিনার",
      slug: "harpic-power-plus-750ml",
      sku: "DRK-CLN-020",
      categorySlug: "cleaning-supplies",
      brandSlug: "reckitt",
      regularPrice: 195,
      discountPrice: 175,
      stock: 115,
      unit: "750 ml",
      emoji: "🧹",
      color1: "#2563eb",
      color2: "#059669",
      badges: ["Daily Essential"],
      flags: { isDailyEssential: true, isBestSeller: true },
      specs: { Volume: "750 ml", GermKill: "Kills 99.9% Germs" },
      description: "Thick liquid disinfectant toilet cleaner that removes tough stains and odors.",
      rating: 4.8,
      reviewCount: 51,
      soldCount: 330,
    },
    {
      name: "Walton 1.8L Stainless Electric Kettle",
      nameBn: "ওয়ালটন ইলেকট্রিক কেটলি ১.৮ লিটার",
      slug: "walton-electric-kettle-1-8l",
      sku: "DRK-ELC-021",
      categorySlug: "electronics",
      brandSlug: "walton",
      regularPrice: 1450,
      discountPrice: 1190,
      stock: 8,
      unit: "1 pc",
      emoji: "🔌",
      color1: "#0f766e",
      color2: "#f97316",
      badges: ["Flash Deal", "Sale"],
      flags: { isFlashSale: true, isTrending: true, isNewArrival: true },
      specs: { Capacity: "1.8 Litre", Power: "1500W Rapid Boil", Warranty: "1 Year Official Warranty" },
      description: "Double-layer stainless steel electric kettle with auto shut-off and boil-dry protection.",
      rating: 4.6,
      reviewCount: 18,
      soldCount: 92,
    },
    {
      name: "ACI Pure Deshi Masoor Dal",
      nameBn: "এসিআই পিওর দেশি মসুর ডাল",
      slug: "aci-pure-masoor-dal-1kg",
      sku: "DRK-DAL-022",
      categorySlug: "rice-dal-pulses",
      brandSlug: "aci-pure",
      regularPrice: 160,
      discountPrice: 145,
      stock: 140,
      unit: "1 kg",
      emoji: "🫘",
      color1: "#ea580c",
      color2: "#f59e0b",
      badges: ["Daily Essential"],
      flags: { isDailyEssential: true },
      specs: { Weight: "1 kg", Grade: "Premium Deshi Red Lentils" },
      description: "Quick-cooking, high-protein deshi red lentils cleaned and packed hygienically.",
      rating: 4.8,
      reviewCount: 25,
      soldCount: 215,
    },
    {
      name: "Pran Premium Deshi Ghee",
      nameBn: "প্রাণ খাঁটি দেশি ঘি",
      slug: "pran-premium-ghee-400g",
      sku: "DRK-GHE-023",
      categorySlug: "oil-ghee",
      brandSlug: "pran",
      regularPrice: 680,
      discountPrice: 620,
      stock: 42,
      unit: "400 g",
      emoji: "🧈",
      color1: "#f59e0b",
      color2: "#d97706",
      badges: ["Sale"],
      flags: { isFeatured: true, isTrending: true },
      specs: { Weight: "400 g", Container: "Glass Jar", Source: "100% Pure Milk Fat" },
      description: "Rich granular aromatic ghee crafted from pure cow milk fat for biryani and sweets.",
      rating: 4.7,
      reviewCount: 21,
      soldCount: 128,
    },
    {
      name: "DORKAR Non-Stick Fry Pan 24cm",
      nameBn: "নন-স্টিক ফ্রাই প্যান ২৪ সেমি",
      slug: "dorkar-nonstick-fry-pan-24cm",
      sku: "DRK-HOM-024",
      categorySlug: "home-kitchen",
      brandSlug: "dorkar-fresh",
      regularPrice: 850,
      discountPrice: 690,
      stock: 5,
      unit: "1 pc",
      emoji: "🍳",
      color1: "#334155",
      color2: "#f97316",
      badges: ["New", "Sale"],
      flags: { isNewArrival: true },
      specs: { Diameter: "24 cm", Coating: "PFOA-Free Granite Non-Stick", Handle: "Heat-Resistant Bakelite" },
      description: "Durable granite-coated non-stick fry pan requiring minimal oil for healthy cooking.",
      rating: 4.6,
      reviewCount: 14,
      soldCount: 68,
    },
    {
      name: "DORKAR Cotton Kitchen Towel Set (3 pcs)",
      nameBn: "কটন কিচেন টাওয়েল সেট",
      slug: "dorkar-cotton-kitchen-towel-set",
      sku: "DRK-FSH-025",
      categorySlug: "fashion-lifestyle",
      brandSlug: "dorkar-fresh",
      regularPrice: 280,
      discountPrice: 240,
      stock: 75,
      unit: "3 pcs",
      emoji: "🧺",
      color1: "#059669",
      color2: "#0ea5e9",
      badges: ["New"],
      flags: { isNewArrival: true },
      specs: { Material: "100% Combed Cotton", Pack: "3 Towels" },
      description: "Soft, highly absorbent cotton towels ideal for kitchen and everyday home use.",
      rating: 4.5,
      reviewCount: 11,
      soldCount: 74,
    },
    {
      name: "DORKAR Adult Cat Food Ocean Fish",
      nameBn: "ক্যাট ফুড ওশান ফিশ ১.২ কেজি",
      slug: "adult-cat-food-ocean-fish-1-2kg",
      sku: "DRK-PET-026",
      categorySlug: "pet-care",
      brandSlug: "dorkar-fresh",
      regularPrice: 550,
      discountPrice: 495,
      stock: 34,
      unit: "1.2 kg",
      emoji: "🐾",
      color1: "#8b5cf6",
      color2: "#059669",
      badges: ["Trending"],
      flags: { isNewArrival: true },
      specs: { Weight: "1.2 kg", Flavor: "Ocean Fish & Taurine", Age: "Adult Cats 1+ Year" },
      description: "Balanced nutrition dry kibble with omega-3 & taurine for healthy coat and vision.",
      rating: 4.8,
      reviewCount: 16,
      soldCount: 88,
    },
    {
      name: "DORKAR A4 Premium Copier Paper (500 Sheets)",
      nameBn: "এ৪ প্রিমিয়াম কপিয়ার পেপার",
      slug: "a4-premium-copier-paper-500",
      sku: "DRK-STN-027",
      categorySlug: "stationery",
      brandSlug: "dorkar-fresh",
      regularPrice: 480,
      discountPrice: 430,
      stock: 60,
      unit: "1 Ream (500 sheets)",
      emoji: "📄",
      color1: "#0284c7",
      color2: "#475569",
      badges: ["New"],
      flags: { isNewArrival: true },
      specs: { Size: "A4 (210 x 297 mm)", GSM: "80 GSM Bright White", Sheets: "500 Sheets" },
      description: "Jam-free 80 GSM bright white A4 paper for home, school, and office printing.",
      rating: 4.7,
      reviewCount: 12,
      soldCount: 95,
    },
    {
      name: "Pran Tomato Ketchup Bottle",
      nameBn: "প্রাণ টমেটো কেচাপ",
      slug: "pran-tomato-ketchup-340g",
      sku: "DRK-GRC-028",
      categorySlug: "grocery-food",
      brandSlug: "pran",
      regularPrice: 125,
      discountPrice: 110,
      stock: 130,
      unit: "340 g",
      emoji: "🥫",
      color1: "#ef4444",
      color2: "#059669",
      badges: ["Best Seller"],
      flags: { isDailyEssential: true, isBestSeller: true },
      specs: { Weight: "340 g", Packaging: "Glass Bottle" },
      description: "Rich, tangy tomato ketchup made from vine-ripened tomatoes.",
      rating: 4.7,
      reviewCount: 29,
      soldCount: 260,
    },
  ];

  const productMap: Record<string, { id: string; price: number; name: string; sku: string; image: string }> = {};

  for (const p of productsData) {
    const svgFilename = `${p.slug}.svg`;
    const svgContent = createProductSvg(p.name, p.categorySlug.replace(/-/g, " "), p.color1, p.color2, p.emoji);
    fs.writeFileSync(path.join(prodImgDir, svgFilename), svgContent, "utf-8");

    const imagePath = `/images/products/${svgFilename}`;
    const discountPercent = p.discountPrice
      ? Math.round(((p.regularPrice - p.discountPrice) / p.regularPrice) * 100)
      : 0;

    const rec = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {
        name: p.name,
        nameBn: p.nameBn,
        regularPrice: p.regularPrice,
        discountPrice: p.discountPrice ?? null,
        discountPercent,
        stock: p.stock,
        images: [imagePath],
        badges: p.badges,
        isFeatured: Boolean(p.flags.isFeatured),
        isTrending: Boolean(p.flags.isTrending),
        isNewArrival: Boolean(p.flags.isNewArrival),
        isBestSeller: Boolean(p.flags.isBestSeller),
        isDailyEssential: Boolean(p.flags.isDailyEssential),
        isFlashSale: Boolean(p.flags.isFlashSale),
      },
      create: {
        name: p.name,
        nameBn: p.nameBn,
        slug: p.slug,
        sku: p.sku,
        description: p.description,
        shortDescription: `${p.nameBn} • ${p.unit}`,
        specifications: p.specs,
        regularPrice: p.regularPrice,
        discountPrice: p.discountPrice ?? null,
        discountPercent,
        stock: p.stock,
        lowStockThreshold: 10,
        unit: p.unit,
        images: [imagePath],
        rating: p.rating,
        reviewCount: p.reviewCount,
        soldCount: p.soldCount,
        badges: p.badges,
        isFeatured: Boolean(p.flags.isFeatured),
        isTrending: Boolean(p.flags.isTrending),
        isNewArrival: Boolean(p.flags.isNewArrival),
        isBestSeller: Boolean(p.flags.isBestSeller),
        isDailyEssential: Boolean(p.flags.isDailyEssential),
        isFlashSale: Boolean(p.flags.isFlashSale),
        isActive: true,
        categoryId: categoryMap[p.categorySlug],
        brandId: brandMap[p.brandSlug],
      },
    });
    productMap[p.slug] = {
      id: rec.id,
      price: rec.discountPrice ?? rec.regularPrice,
      name: rec.name,
      sku: rec.sku,
      image: imagePath,
    };
  }

  // 5. Banners
  const bannersData = [
    {
      filename: "hero-fresh-grocery.svg",
      title: "Fresh Groceries Delivered",
      titleBn: "তাজা বাজার এখন আপনার দোরগোড়ায়",
      subtitle: "Up to 25% OFF on Daily Essentials, Rice, Oil & Fresh Produce",
      bgStart: "#064e3b",
      bgEnd: "#059669",
      accent: "#fb923c",
      ctaText: "Shop Groceries",
      ctaLink: "/products?category=grocery-food",
      placement: BannerPlacement.HERO,
      sortOrder: 1,
    },
    {
      filename: "hero-flash-deals.svg",
      title: "Superstore Flash Sale",
      titleBn: "মেগা ফ্ল্যাশ সেল চলছে",
      subtitle: "Unbeatable Prices on Hilsa, Electronics, Baby Care & More",
      bgStart: "#c2410c",
      bgEnd: "#ea580c",
      accent: "#fde047",
      ctaText: "View Flash Deals",
      ctaLink: "/products?flashSale=true",
      placement: BannerPlacement.HERO,
      sortOrder: 2,
    },
    {
      filename: "mid-promo-kitchen.svg",
      title: "Stock Up Your Kitchen",
      titleBn: "মাসিক বাজার প্যাকেজ",
      subtitle: "Free Delivery on Orders Over ৳1,500 in Dhaka Metro",
      bgStart: "#0f766e",
      bgEnd: "#047857",
      accent: "#f97316",
      ctaText: "Explore Deals",
      ctaLink: "/products?sort=best-selling",
      placement: BannerPlacement.MID_PROMO,
      sortOrder: 1,
    },
  ];

  const existingBanners = await prisma.banner.count();
  for (const b of bannersData) {
    fs.writeFileSync(
      path.join(bannerImgDir, b.filename),
      createBannerSvg(b.title, b.subtitle, b.bgStart, b.bgEnd, b.accent),
      "utf-8"
    );
  }
  if (existingBanners === 0) {
    await prisma.banner.createMany({
      data: bannersData.map((b) => ({
        title: b.title,
        titleBn: b.titleBn,
        subtitle: b.subtitle,
        imageUrl: `/images/banners/${b.filename}`,
        ctaText: b.ctaText,
        ctaLink: b.ctaLink,
        placement: b.placement,
        sortOrder: b.sortOrder,
        isActive: true,
      })),
    });
  }

  // 6. Flash Sale
  const existingFlash = await prisma.flashSale.findFirst({ where: { isActive: true } });
  if (!existingFlash) {
    const now = new Date();
    const endsAt = new Date(now.getTime() + 48 * 60 * 60 * 1000);
    await prisma.flashSale.create({
      data: {
        title: "DORKAR Mega Flash Sale",
        subtitle: "Limited-time savings on top Bangladeshi essentials",
        startsAt: now,
        endsAt,
        isActive: true,
      },
    });
  }

  // 7. Delivery Areas across Bangladesh
  const deliveryAreas = [
    { district: "Dhaka", city: "Dhaka", area: "Dhanmondi", deliveryCharge: 50, freeDeliveryMin: 1500, minOrderAmount: 200, estimatedWindow: "Same Day (Selected Slot)" },
    { district: "Dhaka", city: "Dhaka", area: "Gulshan", deliveryCharge: 50, freeDeliveryMin: 1500, minOrderAmount: 200, estimatedWindow: "Same Day (Selected Slot)" },
    { district: "Dhaka", city: "Dhaka", area: "Banani", deliveryCharge: 50, freeDeliveryMin: 1500, minOrderAmount: 200, estimatedWindow: "Same Day (Selected Slot)" },
    { district: "Dhaka", city: "Dhaka", area: "Uttara", deliveryCharge: 60, freeDeliveryMin: 1500, minOrderAmount: 200, estimatedWindow: "Same Day (Selected Slot)" },
    { district: "Dhaka", city: "Dhaka", area: "Mirpur", deliveryCharge: 60, freeDeliveryMin: 1500, minOrderAmount: 200, estimatedWindow: "Same Day (Selected Slot)" },
    { district: "Dhaka", city: "Dhaka", area: "Mohammadpur", deliveryCharge: 50, freeDeliveryMin: 1500, minOrderAmount: 200, estimatedWindow: "Same Day (Selected Slot)" },
    { district: "Dhaka", city: "Dhaka", area: "Motijheel", deliveryCharge: 60, freeDeliveryMin: 1500, minOrderAmount: 200, estimatedWindow: "Same Day (Selected Slot)" },
    { district: "Dhaka", city: "Dhaka", area: "Badda", deliveryCharge: 60, freeDeliveryMin: 1500, minOrderAmount: 200, estimatedWindow: "Same Day (Selected Slot)" },
    { district: "Gazipur", city: "Gazipur", area: "Tongi", deliveryCharge: 80, freeDeliveryMin: 2000, minOrderAmount: 300, estimatedWindow: "Next Day" },
    { district: "Narayanganj", city: "Narayanganj", area: "Chashara", deliveryCharge: 80, freeDeliveryMin: 2000, minOrderAmount: 300, estimatedWindow: "Next Day" },
    { district: "Chattogram", city: "Chattogram", area: "Agrabad", deliveryCharge: 100, freeDeliveryMin: 2500, minOrderAmount: 400, estimatedWindow: "1-2 Business Days" },
    { district: "Chattogram", city: "Chattogram", area: "GEC Circle", deliveryCharge: 100, freeDeliveryMin: 2500, minOrderAmount: 400, estimatedWindow: "1-2 Business Days" },
    { district: "Sylhet", city: "Sylhet", area: "Zindabazar", deliveryCharge: 110, freeDeliveryMin: 2500, minOrderAmount: 400, estimatedWindow: "2-3 Business Days" },
    { district: "Rajshahi", city: "Rajshahi", area: "Shaheb Bazar", deliveryCharge: 110, freeDeliveryMin: 2500, minOrderAmount: 400, estimatedWindow: "2-3 Business Days" },
    { district: "Khulna", city: "Khulna", area: "Shib Bari", deliveryCharge: 110, freeDeliveryMin: 2500, minOrderAmount: 400, estimatedWindow: "2-3 Business Days" },
  ];

  for (const area of deliveryAreas) {
    await prisma.deliveryArea.upsert({
      where: { district_city_area: { district: area.district, city: area.city, area: area.area } },
      update: area,
      create: area,
    });
  }

  // 8. Coupons
  const coupons = [
    {
      code: "DORKAR10",
      description: "10% off on orders over ৳500 (max ৳250)",
      discountType: DiscountType.PERCENTAGE,
      discountValue: 10,
      minOrderAmount: 500,
      maxDiscount: 250,
      usageLimit: 500,
      isActive: true,
    },
    {
      code: "FRESH100",
      description: "Flat ৳100 off on orders over ৳1,200",
      discountType: DiscountType.FIXED,
      discountValue: 100,
      minOrderAmount: 1200,
      usageLimit: 300,
      isActive: true,
    },
    {
      code: "WELCOME50",
      description: "Flat ৳50 welcome discount on orders over ৳300",
      discountType: DiscountType.FIXED,
      discountValue: 50,
      minOrderAmount: 300,
      usageLimit: 1000,
      isActive: true,
    },
  ];
  for (const c of coupons) {
    await prisma.coupon.upsert({
      where: { code: c.code },
      update: c,
      create: c,
    });
  }

  // 9. Site Settings
  const settings = [
    {
      key: "announcement",
      value: {
        text: "Welcome to দরকার (DORKAR) — Free delivery on Dhaka orders over ৳1,500 | Use code DORKAR10 for 10% OFF",
        enabled: true,
      },
    },
    {
      key: "contact",
      value: {
        phone: "+880 9612-345678",
        email: "support@dorkar.com.bd",
        address: "House 18, Road 27, Dhanmondi, Dhaka 1209, Bangladesh",
        hours: "Everyday 8:00 AM - 10:00 PM",
      },
    },
    {
      key: "seo",
      value: {
        title: "দরকার (DORKAR) – Bangladesh's Premium Online Superstore",
        description: "Shop fresh groceries, fish, meat, dairy, baby care, electronics & daily essentials online at DORKAR.",
        keywords: "DORKAR, দরকার, online grocery Bangladesh, supermarket Dhaka, fresh fish meat",
      },
    },
    {
      key: "delivery_slots",
      value: [
        "Morning (9:00 AM - 12:00 PM)",
        "Afternoon (12:00 PM - 4:00 PM)",
        "Evening (4:00 PM - 8:00 PM)",
        "Next Day Morning (9:00 AM - 12:00 PM)",
      ],
    },
    {
      key: "payment_settings",
      value: {
        codEnabled: true,
        bkashEnabled: Boolean(process.env.BKASH_APP_KEY),
        nagadEnabled: Boolean(process.env.NAGAD_MERCHANT_ID),
        rocketEnabled: Boolean(process.env.ROCKET_MERCHANT_ID),
        cardEnabled: Boolean(process.env.SSLCOMMERZ_STORE_ID),
      },
    },
  ];

  for (const s of settings) {
    await prisma.siteSetting.upsert({
      where: { key: s.key },
      update: { value: s.value },
      create: s,
    });
  }

  // 10. Sample Review & Sample Orders for Analytics & Tracking
  const rice = productMap["aci-pure-miniket-rice-5kg"];
  const oil = productMap["rupchanda-soybean-oil-5l"];
  if (rice) {
    await prisma.review.upsert({
      where: { productId_userId: { productId: rice.id, userId: customer.id } },
      update: {},
      create: {
        productId: rice.id,
        userId: customer.id,
        rating: 5,
        title: "Very clean and authentic Miniket",
        comment: "Cooks really well and zero stones. Delivery from DORKAR was right on schedule!",
        isVerifiedPurchase: true,
      },
    });
  }

  const existingOrder = await prisma.order.findFirst();
  if (!existingOrder && rice && oil) {
    const o1Sub = rice.price * 2 + oil.price;
    await prisma.order.create({
      data: {
        orderNumber: "DRK-20261128-1001",
        userId: customer.id,
        customerName: "Rahim Uddin",
        customerPhone: "01711223344",
        customerEmail: "customer@dorkar.com.bd",
        district: "Dhaka",
        city: "Dhaka",
        area: "Dhanmondi",
        deliveryAddress: "House 24, Road 9/A, Dhanmondi R/A",
        deliverySlot: "Morning (9:00 AM - 12:00 PM)",
        paymentMethod: PaymentMethod.COD,
        paymentStatus: PaymentStatus.PAID,
        subtotal: o1Sub,
        discountAmount: 0,
        deliveryCharge: 0,
        totalAmount: o1Sub,
        status: OrderStatus.DELIVERED,
        items: {
          create: [
            {
              productId: rice.id,
              productName: rice.name,
              productSku: rice.sku,
              productImage: rice.image,
              price: rice.price,
              quantity: 2,
              total: rice.price * 2,
            },
            {
              productId: oil.id,
              productName: oil.name,
              productSku: oil.sku,
              productImage: oil.image,
              price: oil.price,
              quantity: 1,
              total: oil.price,
            },
          ],
        },
        statusHistory: {
          create: [
            { status: OrderStatus.PENDING, note: "Order placed by customer", updatedBy: "System" },
            { status: OrderStatus.CONFIRMED, note: "Confirmed by DORKAR dispatch", updatedBy: admin.email },
            { status: OrderStatus.DELIVERED, note: "Delivered to customer", updatedBy: "Rider #12" },
          ],
        },
      },
    });
  }

  console.log("Assigning demo stores to products...");
  await prisma.product.updateMany({
    where: { slug: { in: ["dorkar-cotton-kitchen-towel-set", "dorkar-nonstick-fry-pan-24cm", "walton-electric-kettle-1-8l"] } },
    data: { storeId: sahilStore.id },
  });
  await prisma.product.updateMany({
    where: { storeId: null },
    data: { storeId: officialStore.id },
  });

  console.log("Seed completed successfully!");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
