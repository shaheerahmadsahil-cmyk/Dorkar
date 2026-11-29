"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, ShoppingCart, Store, PlusCircle, User } from "lucide-react";
import { useStore } from "./StoreProvider";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { cartCount, setIsCartOpen, user } = useStore();

  const isActive = (path: string) => pathname === path;

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] px-2 py-1.5 flex items-center justify-around print:hidden">
      <Link
        href="/"
        className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-semibold ${
          isActive("/") ? "text-[#004C3F]" : "text-slate-600"
        }`}
      >
        <Home className="w-5 h-5" />
        <span>Home</span>
      </Link>

      <Link
        href="/stores"
        className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-semibold ${
          isActive("/stores") ? "text-[#16A34A]" : "text-slate-600"
        }`}
      >
        <Store className="w-5 h-5" />
        <span>Shops</span>
      </Link>

      <button
        type="button"
        onClick={() => setIsCartOpen(true)}
        className="relative flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-semibold text-slate-600"
      >
        <div className="relative">
          <ShoppingCart className="w-5 h-5 text-[#004C3F]" />
          {cartCount > 0 && (
            <span className="absolute -top-1.5 -right-2 bg-[#FF9900] text-[#131921] text-[10px] font-black min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center">
              {cartCount}
            </span>
          )}
        </div>
        <span>Cart</span>
      </button>

      <Link
        href={user?.store ? "/seller" : "/sell"}
        className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl text-[11px] font-semibold whitespace-nowrap ${
          isActive("/sell") || isActive("/seller") ? "text-[#15803D]" : "text-slate-600"
        }`}
      >
        <PlusCircle className="w-5 h-5" />
        <span>{user?.store ? "Seller" : "Sell Free"}</span>
      </Link>

      <Link
        href="/account"
        className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-semibold ${
          isActive("/account") ? "text-[#16A34A]" : "text-slate-600"
        }`}
      >
        <User className="w-5 h-5" />
        <span>Account</span>
      </Link>
    </nav>
  );
}
