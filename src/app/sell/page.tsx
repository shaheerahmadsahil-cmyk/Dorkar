"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ShieldCheck, Store, Truck, Upload, Wallet } from "lucide-react";
import { useStore } from "@/components/StoreProvider";

const BUSINESS_CATEGORIES = [
  "Grocery & Daily Needs",
  "Fashion & Lifestyle",
  "Electronics & Gadgets",
  "Health & Beauty",
  "Home & Kitchen",
  "Baby Food & Care",
  "Fruits, Fish & Meat",
  "Stationery & Books",
  "General Superstore",
];

export default function SellOnDorkarPage() {
  const router = useRouter();
  const { user, refreshUser, showToast } = useStore();

  const [fullName, setFullName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [email, setEmail] = useState(user?.email || "");
  const [password, setPassword] = useState("");
  const [storeName, setStoreName] = useState("");
  const [storeDescription, setStoreDescription] = useState("");
  const [storeLogo, setStoreLogo] = useState("");
  const [storeBanner, setStoreBanner] = useState("");
  const [storeAddress, setStoreAddress] = useState("");
  const [district, setDistrict] = useState("Dhaka");
  const [area, setArea] = useState("Dhanmondi");
  const [businessCategory, setBusinessCategory] = useState(BUSINESS_CATEGORIES[0]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user?.store) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <Store className="w-16 h-16 text-emerald-600 mx-auto" />
        <h1 className="text-2xl font-black text-gray-900">Your Store: {user.store.name}</h1>
        <p className="text-sm text-gray-600">
          Status: <span className="font-bold text-emerald-700">{user.store.status}</span>
        </p>
        <div className="flex justify-center gap-3">
          <Link href="/seller" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-3 rounded-xl text-sm">
            Open Seller Dashboard →
          </Link>
          {user.store.status === "APPROVED" && (
            <Link href={`/store/${user.store.slug}`} className="border border-gray-300 font-bold px-6 py-3 rounded-xl text-sm">
              View Public Store
            </Link>
          )}
        </div>
      </div>
    );
  }

  const handleUpload = async (file: File, setter: (url: string) => void) => {
    if (!user) {
      showToast("Sign in first to upload files, or paste an image URL.", "error");
      return;
    }
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok && data.url) {
      setter(data.url);
      showToast("Image uploaded!");
    } else {
      showToast(data.error || "Upload failed", "error");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/seller/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: user?.name || fullName,
          phone: phone || user?.phone || "",
          email: user?.email || email,
          password: user ? undefined : password,
          storeName,
          storeDescription,
          storeLogo: storeLogo || undefined,
          storeBanner: storeBanner || undefined,
          storeAddress,
          district,
          city: district,
          area,
          businessCategory,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create store.");
        return;
      }
      await refreshUser();
      showToast("Your free store has been created!");
      router.push("/seller");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-10">
      {/* Hero */}
      <div className="bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-700 text-white rounded-3xl p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-lg">
        <div className="lg:col-span-7 space-y-4">
          <span className="inline-block bg-orange-500 text-white text-xs font-black px-3 py-1 rounded-full uppercase">
            100% Free Store Builder • No Monthly Fee
          </span>
          <h1 className="text-3xl sm:text-4xl font-black leading-tight">
            Launch Your Free Online Shop on দরকার (DORKAR)
          </h1>
          <p className="text-sm sm:text-base text-emerald-100">
            Anyone in Bangladesh can open a shop for free, get a custom storefront link (e.g.{" "}
            <code className="bg-black/20 px-1.5 py-0.5 rounded">dorkar.com/store/your-shop</code>), chat with buyers in real time, and ship nationwide.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 text-xs font-semibold">
            <div className="flex items-center gap-2 bg-white/10 rounded-xl p-2.5">
              <CheckCircle2 className="w-4 h-4 text-orange-400 shrink-0" /> Free Registration
            </div>
            <div className="flex items-center gap-2 bg-white/10 rounded-xl p-2.5">
              <Wallet className="w-4 h-4 text-orange-400 shrink-0" /> COD &amp; SSLCommerz
            </div>
            <div className="flex items-center gap-2 bg-white/10 rounded-xl p-2.5">
              <Truck className="w-4 h-4 text-orange-400 shrink-0" /> Pathao / Steadfast / RedX
            </div>
          </div>
        </div>
        <div className="lg:col-span-5 bg-white/10 backdrop-blur rounded-2xl p-6 space-y-3 text-sm border border-white/20">
          <div className="font-bold text-base flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-orange-400" /> Why Sell on DORKAR?
          </div>
          <ul className="space-y-2 text-xs text-emerald-50">
            <li>• Zero mandatory monthly subscription or listing fee</li>
            <li>• Instant order alerts (In-app, Email &amp; SMS)</li>
            <li>• Private real-time chat with your customers</li>
            <li>• Full earnings dashboard &amp; bKash/Nagad/Bank payouts</li>
          </ul>
        </div>
      </div>

      {/* Registration Form */}
      <form onSubmit={handleSubmit} className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 max-w-4xl mx-auto space-y-6 shadow-sm">
        <h2 className="text-2xl font-black text-gray-900">Create Your Free Store</h2>

        {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm p-3.5 rounded-xl">{error}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Full Name *</label>
            <input
              required
              value={user?.name || fullName}
              onChange={(e) => setFullName(e.target.value)}
              disabled={Boolean(user)}
              placeholder="e.g. Sahil Ahmad"
              className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl disabled:bg-gray-100"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Phone Number *</label>
            <input
              required
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="017XXXXXXXX"
              className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Email Address *</label>
            <input
              required
              type="email"
              value={user?.email || email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={Boolean(user)}
              placeholder="shop@example.com"
              className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl disabled:bg-gray-100"
            />
          </div>
          {!user && (
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Password *</label>
              <input
                required
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl"
              />
            </div>
          )}
        </div>

        <div className="border-t border-gray-100 pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Store Name *</label>
            <input
              required
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              placeholder="e.g. Sahil Fashion"
              className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Business Category *</label>
            <select
              value={businessCategory}
              onChange={(e) => setBusinessCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl bg-white"
            >
              {BUSINESS_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-gray-700 mb-1">Store Description *</label>
            <textarea
              required
              rows={3}
              value={storeDescription}
              onChange={(e) => setStoreDescription(e.target.value)}
              placeholder="Tell customers what your shop sells..."
              className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">District *</label>
            <input
              required
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Area *</label>
            <input
              required
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-gray-700 mb-1">Store Pickup / Shop Address *</label>
            <input
              required
              value={storeAddress}
              onChange={(e) => setStoreAddress(e.target.value)}
              placeholder="Shop #, Market / House, Road"
              className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Store Logo URL (optional)</label>
            <div className="flex gap-2">
              <input
                value={storeLogo}
                onChange={(e) => setStoreLogo(e.target.value)}
                placeholder="https://... or upload"
                className="flex-1 px-3 py-2 border border-gray-200 rounded-xl text-xs"
              />
              {user && (
                <label className="cursor-pointer bg-gray-100 hover:bg-gray-200 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1">
                  <Upload className="w-3.5 h-3.5" />
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0], setStoreLogo)} />
                </label>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Store Banner URL (optional)</label>
            <div className="flex gap-2">
              <input
                value={storeBanner}
                onChange={(e) => setStoreBanner(e.target.value)}
                placeholder="https://... or upload"
                className="flex-1 px-3 py-2 border border-gray-200 rounded-xl text-xs"
              />
              {user && (
                <label className="cursor-pointer bg-gray-100 hover:bg-gray-200 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1">
                  <Upload className="w-3.5 h-3.5" />
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0], setStoreBanner)} />
                </label>
              )}
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white font-black py-3.5 rounded-xl text-sm shadow-md transition-colors"
        >
          {submitting ? "Creating Your Free Store..." : "Create Free Store & Open Dashboard →"}
        </button>
      </form>
    </div>
  );
}
