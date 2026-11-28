"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: "CUSTOMER" | "SELLER" | "ADMIN" | "SUPER_ADMIN" | "MANAGER" | "ORDER_MANAGER" | "PRODUCT_MANAGER" | "SUPPORT_STAFF";
  isVerified: boolean;
  store?: {
    id: string;
    name: string;
    slug: string;
    status: string;
    isVerified: boolean;
  } | null;
}

export interface CartProduct {
  id: string;
  name: string;
  nameBn?: string | null;
  slug: string;
  sku: string;
  regularPrice: number;
  discountPrice?: number | null;
  stock: number;
  unit: string;
  images: string[];
  store?: {
    id: string;
    name: string;
    slug: string;
    shippingFee: number;
    freeShippingMin: number;
    codEnabled: boolean;
  } | null;
}

export interface CartItem {
  id: string;
  productId: string;
  quantity: number;
  product: CartProduct;
}

export interface DeliveryAreaInfo {
  id: string;
  district: string;
  city: string;
  area: string;
  deliveryCharge: number;
  freeDeliveryMin: number;
  minOrderAmount: number;
  estimatedWindow: string;
}

export interface RecentProduct {
  id: string;
  name: string;
  slug: string;
  regularPrice: number;
  discountPrice?: number | null;
  images: string[];
  unit: string;
}

interface StoreContextType {
  user: AuthUser | null;
  userLoading: boolean;
  cartItems: CartItem[];
  cartSubtotal: number;
  cartCount: number;
  wishlistIds: string[];
  selectedArea: DeliveryAreaInfo;
  deliveryAreas: DeliveryAreaInfo[];
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  setSelectedArea: (area: DeliveryAreaInfo) => void;
  addToCart: (productId: string, quantity?: number, openDrawer?: boolean) => Promise<boolean>;
  updateCartQty: (itemId: string, quantity: number) => Promise<void>;
  removeCartItem: (itemId: string) => Promise<void>;
  refreshCart: () => Promise<void>;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  toggleWishlist: (productId: string) => Promise<void>;
  recentlyViewed: RecentProduct[];
  trackRecentlyViewed: (p: RecentProduct) => void;
  compareList: any[];
  toggleCompare: (p: any) => void;
  clearCompare: () => void;
  showToast: (message: string, type?: "success" | "error") => void;
}

const DEFAULT_AREA: DeliveryAreaInfo = {
  id: "default-dhaka",
  district: "Dhaka",
  city: "Dhaka",
  area: "Dhanmondi",
  deliveryCharge: 50,
  freeDeliveryMin: 1500,
  minOrderAmount: 200,
  estimatedWindow: "Same Day (Selected Slot)",
};

const StoreContext = createContext<StoreContextType | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [userLoading, setUserLoading] = useState(true);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartSubtotal, setCartSubtotal] = useState(0);
  const [cartCount, setCartCount] = useState(0);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [deliveryAreas, setDeliveryAreas] = useState<DeliveryAreaInfo[]>([DEFAULT_AREA]);
  const [selectedArea, setSelectedAreaState] = useState<DeliveryAreaInfo>(DEFAULT_AREA);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [recentlyViewed, setRecentlyViewed] = useState<RecentProduct[]>([]);
  const [compareList, setCompareList] = useState<any[]>([]);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const showToast = useCallback((message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3200);
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCartItems(data.items || []);
        setCartSubtotal(data.subtotal || 0);
        setCartCount(data.itemCount || 0);
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshWishlist = useCallback(async () => {
    try {
      const res = await fetch("/api/wishlist", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setWishlistIds((data.items || []).map((w: { productId: string }) => w.productId));
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
      }
    } catch {
      // ignore
    } finally {
      setUserLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
    refreshCart();
    refreshWishlist();

    fetch("/api/delivery-areas")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.areas) && data.areas.length > 0) {
          setDeliveryAreas(data.areas);
          const saved = localStorage.getItem("dorkar_area_id");
          const match = data.areas.find((a: DeliveryAreaInfo) => a.id === saved) || data.areas[0];
          setSelectedAreaState(match);
        }
      })
      .catch(() => {});

    try {
      const rv = JSON.parse(localStorage.getItem("dorkar_recently_viewed") || "[]");
      if (Array.isArray(rv)) setRecentlyViewed(rv);
    } catch {
      // ignore
    }
  }, [refreshUser, refreshCart, refreshWishlist]);

  const setSelectedArea = (area: DeliveryAreaInfo) => {
    setSelectedAreaState(area);
    localStorage.setItem("dorkar_area_id", area.id);
    showToast(`Delivery area set to ${area.area}, ${area.district}`);
  };

  const addToCart = async (productId: string, quantity = 1, openDrawer = true) => {
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, quantity }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not add to cart", "error");
        return false;
      }
      setCartItems(data.items || []);
      setCartSubtotal(data.subtotal || 0);
      setCartCount(data.itemCount || 0);
      if (openDrawer) setIsCartOpen(true);
      showToast("Added to your cart");
      return true;
    } catch {
      showToast("Network error adding to cart", "error");
      return false;
    }
  };

  const updateCartQty = async (itemId: string, quantity: number) => {
    const res = await fetch("/api/cart", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId, quantity }),
    });
    if (res.ok) {
      const data = await res.json();
      setCartItems(data.items || []);
      setCartSubtotal(data.subtotal || 0);
      setCartCount(data.itemCount || 0);
    }
  };

  const removeCartItem = async (itemId: string) => {
    const res = await fetch(`/api/cart?itemId=${encodeURIComponent(itemId)}`, { method: "DELETE" });
    if (res.ok) {
      const data = await res.json();
      setCartItems(data.items || []);
      setCartSubtotal(data.subtotal || 0);
      setCartCount(data.itemCount || 0);
    }
  };

  const logout = async () => {
    await fetch("/api/auth/me", { method: "DELETE" });
    setUser(null);
    setWishlistIds([]);
    refreshCart();
    showToast("Signed out successfully");
  };

  const toggleWishlist = async (productId: string) => {
    const res = await fetch("/api/wishlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Please sign in to save wishlist items", "error");
      return;
    }
    if (data.wishlisted) {
      setWishlistIds((prev) => [...new Set([...prev, productId])]);
      showToast("Saved to wishlist");
    } else {
      setWishlistIds((prev) => prev.filter((id) => id !== productId));
      showToast("Removed from wishlist");
    }
  };

  const trackRecentlyViewed = useCallback((p: RecentProduct) => {
    setRecentlyViewed((prev) => {
      const next = [p, ...prev.filter((item) => item.id !== p.id)].slice(0, 8);
      try {
        localStorage.setItem("dorkar_recently_viewed", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const toggleCompare = useCallback(
    (p: any) => {
      setCompareList((prev) => {
        if (prev.some((item) => item.id === p.id)) {
          return prev.filter((item) => item.id !== p.id);
        }
        if (prev.length >= 4) {
          showToast("You can compare up to 4 products at a time.", "error");
          return prev;
        }
        showToast("Added to product comparison");
        return [...prev, p];
      });
    },
    [showToast]
  );

  const clearCompare = useCallback(() => setCompareList([]), []);

  return (
    <StoreContext.Provider
      value={{
        user,
        userLoading,
        cartItems,
        cartSubtotal,
        cartCount,
        wishlistIds,
        selectedArea,
        deliveryAreas,
        isCartOpen,
        setIsCartOpen,
        setSelectedArea,
        addToCart,
        updateCartQty,
        removeCartItem,
        refreshCart,
        refreshUser,
        logout,
        toggleWishlist,
        recentlyViewed,
        trackRecentlyViewed,
        compareList,
        toggleCompare,
        clearCompare,
        showToast,
      }}
    >
      {children}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg text-sm font-medium text-white transition-all ${
            toast.type === "error" ? "bg-red-600" : "bg-emerald-700"
          }`}
        >
          {toast.message}
        </div>
      )}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
