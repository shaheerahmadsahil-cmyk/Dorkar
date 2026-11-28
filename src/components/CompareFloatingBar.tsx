"use client";

import React from "react";
import Link from "next/link";
import { Scale, X } from "lucide-react";
import { useStore } from "./StoreProvider";

export function CompareFloatingBar() {
  const { compareList, clearCompare } = useStore();
  if (compareList.length === 0) return null;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 bg-gray-900 text-white px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-4 border border-gray-700 print:hidden">
      <div className="flex items-center gap-2 text-xs font-bold">
        <Scale className="w-4 h-4 text-orange-400" />
        <span>Compare ({compareList.length}/4)</span>
      </div>
      <Link
        href="/compare"
        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-1.5 rounded-xl"
      >
        Compare Now →
      </Link>
      <button type="button" onClick={clearCompare} className="text-gray-400 hover:text-white" aria-label="Clear compare">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
