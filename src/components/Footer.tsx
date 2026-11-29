"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Mail, MapPin, Phone, ShieldCheck, Truck, RefreshCw, CreditCard } from "lucide-react";

export function Footer() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      setMsg(data.message || data.error);
      if (res.ok) setEmail("");
    } catch {
      setMsg("Could not subscribe right now.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <footer className="bg-[#131921] text-slate-300 mt-16">
      {/* Trust Highlights */}
      <div className="bg-[#004C3F] text-white py-6">
        <div className="max-w-7xl mx-auto px-4 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="flex items-center gap-3">
            <Truck className="w-8 h-8 text-orange-400 shrink-0" />
            <div>
              <div className="font-bold text-sm">Area-Based Delivery</div>
              <div className="text-xs text-emerald-100">Scheduled slots across Bangladesh</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-8 h-8 text-orange-400 shrink-0" />
            <div>
              <div className="font-bold text-sm">100% Authentic Products</div>
              <div className="text-xs text-emerald-100">Quality checked &amp; hygienically packed</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <RefreshCw className="w-8 h-8 text-orange-400 shrink-0" />
            <div>
              <div className="font-bold text-sm">Easy Return Policy</div>
              <div className="text-xs text-emerald-100">Hassle-free doorstep replacement</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <CreditCard className="w-8 h-8 text-orange-400 shrink-0" />
            <div>
              <div className="font-bold text-sm">Flexible Payments</div>
              <div className="text-xs text-emerald-100">COD, bKash, Nagad, Rocket &amp; Cards</div>
            </div>
          </div>
        </div>
      </div>

      {/* Newsletter */}
      <div className="border-b border-gray-800 py-8 px-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-white">Subscribe to DORKAR Weekly Deals</h3>
            <p className="text-xs text-gray-400">Get flash sale alerts, fresh harvest updates &amp; exclusive coupon codes.</p>
          </div>
          <form onSubmit={handleSubscribe} className="flex w-full md:w-auto gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              className="w-full md:w-72 px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-sm text-white placeholder-gray-400 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="bg-orange-500 hover:bg-orange-600 text-white font-semibold px-5 py-2.5 rounded-xl text-sm shrink-0 transition-colors"
            >
              {loading ? "..." : "Subscribe"}
            </button>
          </form>
        </div>
        {msg && <div className="max-w-7xl mx-auto mt-2 text-xs text-emerald-400">{msg}</div>}
      </div>

      {/* Links */}
      <div className="max-w-7xl mx-auto px-4 py-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-sm">
        <div className="col-span-2 md:col-span-1 space-y-3">
          <Link href="/" className="inline-flex items-center bg-white rounded-xl px-3 py-1.5 shadow-sm">
            <img
              src="/images/dorkar-logo.png"
              alt="Dorkar — Bangladesh Marketplace"
              className="h-9 w-auto object-contain"
            />
          </Link>
          <p className="text-xs text-gray-400 leading-relaxed">
            Bangladesh&apos;s trusted online superstore delivering fresh groceries, fish, meat, dairy, baby care, and household essentials.
          </p>
        </div>

        <div>
          <h4 className="font-bold text-white mb-3">Shop Categories</h4>
          <ul className="space-y-2 text-xs text-gray-400">
            <li><Link href="/categories/grocery-food" className="hover:text-emerald-400">Grocery &amp; Food</Link></li>
            <li><Link href="/categories/fruits-vegetables" className="hover:text-emerald-400">Fruits &amp; Vegetables</Link></li>
            <li><Link href="/categories/fish-meat" className="hover:text-emerald-400">Fish &amp; Meat</Link></li>
            <li><Link href="/categories/milk-dairy-eggs" className="hover:text-emerald-400">Milk, Dairy &amp; Eggs</Link></li>
            <li><Link href="/categories/baby-food-care" className="hover:text-emerald-400">Baby Food &amp; Care</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-bold text-white mb-3">Customer Care</h4>
          <ul className="space-y-2 text-xs text-gray-400">
            <li><Link href="/account" className="hover:text-emerald-400">My Account</Link></li>
            <li><Link href="/track-order" className="hover:text-emerald-400">Track Order</Link></li>
            <li><Link href="/cart" className="hover:text-emerald-400">Shopping Cart</Link></li>
            <li><Link href="/products?flashSale=true" className="hover:text-emerald-400">Flash Deals</Link></li>
            <li><Link href="/admin" className="hover:text-orange-400">Admin Portal</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-bold text-white mb-3">Contact Us</h4>
          <ul className="space-y-2 text-xs text-gray-400">
            <li className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>House 18, Road 27, Dhanmondi, Dhaka 1209</span>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>+880 9612-345678</span>
            </li>
            <li className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>support@dorkar.com.bd</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Copyright */}
      <div className="border-t border-gray-800 py-4 px-4 text-xs text-gray-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>© 2026 দরকার (DORKAR) Superstore. All rights reserved.</span>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 bg-gray-800 rounded text-gray-300">Cash on Delivery</span>
            <span className="px-2 py-0.5 bg-gray-800 rounded text-pink-400">bKash</span>
            <span className="px-2 py-0.5 bg-gray-800 rounded text-orange-400">Nagad</span>
            <span className="px-2 py-0.5 bg-gray-800 rounded text-purple-400">Rocket</span>
            <span className="px-2 py-0.5 bg-gray-800 rounded text-blue-400">Cards</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
