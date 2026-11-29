"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Grid2X2, Home, ShoppingCart, Store, User } from "lucide-react";
import { useStore } from "./StoreProvider";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { cartCount, setIsCartOpen } = useStore();

  const isActive = (path: string) => pathname === path;

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#E5E7EB] shadow-[0_-4px_16px_rgba(0,0,0,0.06)] px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center justify-around print:hidden"
    >
      <Link
        href="/"
        className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 min-h-[44px] rounded-xl text-[10px] font-semibold whitespace-nowrap ${
          isActive("/") ? "text-[#15803D]" : "text-slate-600"
        }`}
      >
        <Home className="w-5 h-5" />
        <span>Home</span>
      </Link>

      <Link
        href="/products"
        className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 min-h-[44px] rounded-xl text-[10px] font-semibold whitespace-nowrap ${
          pathname.startsWith("/products") || pathname.startsWith("/categories") ? "text-[#15803D]" : "text-slate-600"
        }`}
      >
        <Grid2X2 className="w-5 h-5" />
        <span>Categories</span>
      </Link>

      <Link
        href="/stores"
        className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 min-h-[44px] rounded-xl text-[10px] font-semibold whitespace-nowrap ${
          isActive("/stores") || pathname.startsWith("/store/") ? "text-[#15803D]" : "text-slate-600"
        }`}
      >
        <Store className="w-5 h-5" />
        <span>Shops</span>
      </Link>

      <button
        type="button"
        onClick={() => setIsCartOpen(true)}
        aria-label="Open shopping cart"
        className="relative flex flex-col items-center justify-center gap-0.5 px-2 py-1 min-h-[44px] rounded-xl text-[10px] font-semibold whitespace-nowrap text-slate-600"
      >
        <div className="relative">
          <ShoppingCart className="w-5 h-5 text-[#15803D]" />
          {cartCount > 0 && (
            <span className="absolute -top-1.5 -right-2 bg-[#F97316] text-white text-[10px] font-black min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center">
              {cartCount}
            </span>
          )}
        </div>
        <span>Cart</span>
      </button>

      <Link
        href="/account"
        className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 min-h-[44px] rounded-xl text-[10px] font-semibold whitespace-nowrap ${
          isActive("/account") ? "text-[#15803D]" : "text-slate-600"
        }`}
      >
        <User className="w-5 h-5" />
        <span>Account</span>
      </Link>
    </nav>
  );
}
