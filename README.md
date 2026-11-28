# দরকার (DORKAR) – Premium Online Superstore

**দরকার (DORKAR)** is a full-stack, production-ready Bangladeshi online superstore built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **PostgreSQL**, and **Prisma ORM**.

---

## Key Features

- **Storefront & Branding**: Clean white UI with emerald green and orange accents, responsive desktop/tablet/mobile layouts, Bengali + English (`দরকার • DORKAR`) branding, and custom SVG product/banner graphics.
- **Homepage**: Announcement bar, location selector, Amazon-style live search bar, responsive mega-menu, hero slider, featured categories, Flash Sale with live countdown, Best Sellers, Trending, New Arrivals, Daily Essentials, Category Spotlights, Recently Viewed, Recommended Products, Newsletter, and Footer.
- **21 Hierarchical Categories**: Dedicated category & subcategory pages with filtering (price range, brand, category, in-stock, discount %, rating) and sorting (popularity, newest, price low-high/high-low, rating).
- **Product Details**: Multi-image gallery with hover zoom, SKU, specifications, stock status, quantity selector, Add to Cart, Buy Now, Wishlist, Customer Reviews, Related Products, and Frequently Bought Together bundle.
- **Cart & Checkout**: Persistent database-backed cart (guest & logged-in), coupon validation (`DORKAR10`, `FRESH100`, `WELCOME50`), area-based Bangladesh delivery charges & free delivery thresholds, delivery time slots, and Cash on Delivery + structured bKash/Nagad/Rocket/SSLCommerz gateway adapters.
- **Customer Account**: Registration with OTP verification, Sign In, Forgot/Reset Password, Profile & Password management, Saved Addresses, Order History, Order Tracking (`/track-order`), Wishlist, and Reviews.
- **Admin Dashboard (`/admin`)**: Sales & order analytics, 7-day revenue chart, low stock alerts, Product CRUD + image upload + bulk CSV import, Order Management (all 9 statuses), Category & Brand management, Coupons, Banners, Flash Sales, Delivery Areas, Site/SEO settings, and CSV report exports.

---

## Local Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` and set `DATABASE_URL` and `JWT_SECRET`.
   If you don't have a standalone PostgreSQL server installed locally, you can use Prisma's built-in local PostgreSQL dev server:
   ```bash
   npx prisma dev -n dorkar
   ```

3. **Push database schema & seed initial data**:
   ```bash
   npx prisma db push
   npx prisma generate
   npx tsx prisma/seed.ts
   ```

4. **Run development or production server**:
   ```bash
   npm run dev
   # or
   npm run build && npm run start
   ```

---

## Demo Credentials (from Seed)

- **Admin**: `admin@dorkar.com.bd` / `Admin@1234`
- **Customer**: `customer@dorkar.com.bd` / `Customer@1234`
- **Sample Coupons**: `DORKAR10`, `FRESH100`, `WELCOME50`
- **Sample Order Tracking**: `DRK-20261128-1001`

---

## Payment Gateways & Cloud Storage Configuration

- **Cash on Delivery (COD)** works out of the box.
- **bKash, Nagad, Rocket, and SSLCommerz (Debit/Credit Card)** require valid merchant credentials in `.env` (see `.env.example`). Unconfigured online gateways are clearly marked and will not fake payment success.
- **Image Uploads** default to local `public/uploads/` and automatically use **Cloudinary** when `STORAGE_PROVIDER="cloudinary"` and Cloudinary credentials are configured.

---

## Production Deployment

1. Provision a managed PostgreSQL database (e.g., Neon, Supabase, Railway, or AWS RDS) and set `DATABASE_URL` and a strong `JWT_SECRET` in your hosting environment.
2. Run `npx prisma db push` and `npx tsx prisma/seed.ts` against the production database.
3. Deploy the Next.js app (`npm run build` / `npm run start`) to Vercel, Railway, Render, or a Node.js VPS behind HTTPS.
4. Schedule automated PostgreSQL backups (`pg_dump`) via your database provider or cron.
