"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  FileText,
  MessageCircle,
  Package,
  Plus,
  Send,
  Settings,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
  Upload,
  Wallet,
} from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { formatBDT } from "@/lib/format";

type SellerTab = "overview" | "products" | "orders" | "messages" | "coupons" | "earnings" | "notifications" | "settings";

function SellerDashboardInner() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as SellerTab) || "overview";
  const { user, refreshUser, showToast } = useStore();

  const [tab, setTab] = useState<SellerTab>(initialTab);
  const [loading, setLoading] = useState(true);
  const [store, setStore] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [lowStock, setLowStock] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [sellerDeleteTarget, setSellerDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [sellerDeleteBusy, setSellerDeleteBusy] = useState(false);
  const [orders, setOrders] = useState<any[]>([]);
  const [sellerOrderFilter, setSellerOrderFilter] = useState<"ALL" | "DELIVERED" | "AWAITING" | "CUSTOMER_CONFIRMED" | "SELLER_CONFIRMED">("ALL");
  const [phoneConfirmOrder, setPhoneConfirmOrder] = useState<any | null>(null);
  const [phoneVerbalChecked, setPhoneVerbalChecked] = useState(false);
  const [phoneCallNote, setPhoneCallNote] = useState("");
  const [phoneConfirmBusy, setPhoneConfirmBusy] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [highlightedOrderId, setHighlightedOrderId] = useState<string | null>(searchParams.get("orderId"));
  const [pushConfigured, setPushConfigured] = useState(false);
  const [pushPublicKey, setPushPublicKey] = useState<string | null>(null);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushStatusMsg, setPushStatusMsg] = useState<string | null>(null);
  const [sellerCoupons, setSellerCoupons] = useState<any[]>([]);
  const [scCode, setScCode] = useState("");
  const [scVal, setScVal] = useState("10");
  const [scMin, setScMin] = useState("300");

  // Messages
  const [conversations, setConversations] = useState<any[]>([]);
  const [activeConv, setActiveConv] = useState<any>(null);
  const [replyText, setReplyText] = useState("");
  const [unreadMsgs, setUnreadMsgs] = useState(0);

  // Add Product Form
  const [pName, setPName] = useState("");
  const [pRegPrice, setPRegPrice] = useState("");
  const [pDiscPrice, setPDiscPrice] = useState("");
  const [pStock, setPStock] = useState("20");
  const [pUnit, setPUnit] = useState("1 pc");
  const [pCatId, setPCatId] = useState("");
  const [pImg, setPImg] = useState("");
  const [pImages, setPImages] = useState<string[]>([]);
  const [pImgUploading, setPImgUploading] = useState(false);
  const [pImgError, setPImgError] = useState<string | null>(null);
  const [pDesc, setPDesc] = useState("");

  // Withdrawal Form
  const [wAmount, setWAmount] = useState("");
  const [wMethod, setWMethod] = useState("BKASH");
  const [wAccount, setWAccount] = useState("");

  // Store Settings Form
  const [sName, setSName] = useState("");
  const [sDesc, setSDesc] = useState("");
  const [sPolicies, setSPolicies] = useState("");
  const [sShipFee, setSShipFee] = useState("60");
  const [sFreeMin, setSFreeMin] = useState("1500");
  const [sCod, setSCod] = useState(true);

  useEffect(() => {
    if (searchParams.get("tab")) setTab(searchParams.get("tab") as SellerTab);
  }, [searchParams]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, prRes, orRes, ctRes, msgRes, ntRes, cpRes] = await Promise.all([
        fetch("/api/seller/overview", { cache: "no-store" }),
        fetch("/api/seller/products", { cache: "no-store" }),
        fetch("/api/seller/orders", { cache: "no-store" }),
        fetch("/api/categories"),
        fetch("/api/messages", { cache: "no-store" }),
        fetch("/api/notifications", { cache: "no-store" }),
        fetch("/api/seller/coupons", { cache: "no-store" }),
      ]);
      if (ovRes.ok) {
        const d = await ovRes.json();
        setStore(d.store);
        setStats(d.stats);
        setLowStock(d.lowStockProducts || []);
        setTransactions(d.transactions || []);
        setWithdrawals(d.withdrawals || []);
        setSName(d.store.name);
        setSDesc(d.store.description || "");
        setSPolicies(d.store.policies || "");
        setSShipFee(String(d.store.shippingFee));
        setSFreeMin(String(d.store.freeShippingMin));
        setSCod(Boolean(d.store.codEnabled));
      }
      if (prRes.ok) setProducts((await prRes.json()).products || []);
      if (orRes.ok) setOrders((await orRes.json()).orders || []);
      if (ctRes.ok) {
        const cats = (await ctRes.json()).categories || [];
        setCategories(cats);
        if (cats[0]) setPCatId((v) => v || cats[0].id);
      }
      if (msgRes.ok) {
        const md = await msgRes.json();
        setConversations(md.conversations || []);
        setUnreadMsgs(md.unreadTotal || 0);
      }
      if (ntRes.ok) {
        const ntData = await ntRes.json();
        setNotifications(ntData.notifications || []);
        setUnreadNotifs(ntData.unreadCount || 0);
      }
      const pushRes = await fetch("/api/push/subscribe", { cache: "no-store" }).catch(() => null);
      if (pushRes && pushRes.ok) {
        const pd = await pushRes.json();
        setPushConfigured(Boolean(pd.configured));
        setPushPublicKey(pd.publicKey || null);
        setPushSubscribed(Boolean(pd.subscribed));
      }
      if (cpRes.ok) setSellerCoupons((await cpRes.json()).coupons || []);
      await refreshUser();
    } finally {
      setLoading(false);
    }
  }, [refreshUser]);

  useEffect(() => {
    if (user?.store) loadAll();
    else setLoading(false);
  }, [user, loadAll]);

  // Real-time SSE notification stream
  useEffect(() => {
    if (!user?.store) return;
    let es: EventSource | null = null;
    let closed = false;

    const connect = () => {
      if (closed) return;
      es = new EventSource("/api/notifications/stream");

      es.addEventListener("sync", (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          if (typeof data.unreadCount === "number") {
            setUnreadNotifs(data.unreadCount);
          }
        } catch {
          // ignore
        }
      });

      es.addEventListener("notification", (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          const notif = data.notification;
          if (!notif) return;
          setNotifications((prev) => {
            if (prev.some((n) => n.id === notif.id)) return prev;
            return [notif, ...prev];
          });
          if (typeof data.unreadCount === "number") {
            setUnreadNotifs(data.unreadCount);
          } else {
            setUnreadNotifs((c) => c + 1);
          }
          showToast(notif.title || "New notification received");
          // Refresh seller orders & stats without full page reload
          if (notif.type === "ORDER") {
            fetch("/api/seller/orders", { cache: "no-store" })
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => {
                if (d?.orders) setOrders(d.orders);
              })
              .catch(() => {});
          }
        } catch {
          // ignore
        }
      });

      es.onerror = () => {
        es?.close();
        if (!closed) {
          setTimeout(connect, 4000);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      es?.close();
    };
  }, [user?.store, showToast]);

  const markNotificationRead = async (id: string) => {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      const d = await res.json();
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      if (typeof d.unreadCount === "number") setUnreadNotifs(d.unreadCount);
    }
  };

  const markAllNotificationsRead = async () => {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    if (res.ok) {
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadNotifs(0);
      showToast("All notifications marked as read");
    }
  };

  const openNotification = async (n: any) => {
    if (!n.isRead) {
      await markNotificationRead(n.id);
    }
    setNotifDropdownOpen(false);
    if (n.orderId) {
      setHighlightedOrderId(n.orderId);
      setTab("orders");
    } else if (n.link?.includes("tab=orders")) {
      const match = n.link.match(/orderId=([^&]+)/);
      if (match) setHighlightedOrderId(match[1]);
      setTab("orders");
    } else {
      setTab("notifications");
    }
  };

  const handleEnablePush = async () => {
    setPushBusy(true);
    setPushStatusMsg(null);
    try {
      if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator)) {
        setPushStatusMsg("Browser push notifications are not supported on this device/browser.");
        return;
      }
      if (!pushConfigured || !pushPublicKey) {
        setPushStatusMsg("Server VAPID keys are not configured yet. Contact admin to configure Web Push.");
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushStatusMsg("Notification permission was denied. Please allow notifications in browser settings.");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      const padding = "=".repeat((4 - (pushPublicKey.length % 4)) % 4);
      const base64 = (pushPublicKey + padding).replace(/-/g, "+").replace(/_/g, "/");
      const rawData = window.atob(base64);
      const outputArray = new Uint8Array(rawData.length);
      for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: outputArray,
      });

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
      if (res.ok) {
        setPushSubscribed(true);
        setPushStatusMsg("Browser push notifications enabled for this device!");
        showToast("Browser push notifications enabled!");
      } else {
        setPushStatusMsg("Failed to save push subscription on server.");
      }
    } catch (err) {
      setPushStatusMsg(err instanceof Error ? err.message : "Could not enable push notifications.");
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePush = async () => {
    setPushBusy(true);
    setPushStatusMsg(null);
    try {
      let endpoint = "";
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        const sub = await reg?.pushManager.getSubscription();
        if (sub) {
          endpoint = sub.endpoint;
          await sub.unsubscribe();
        }
      }
      await fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });
      setPushSubscribed(false);
      setPushStatusMsg("Browser push notifications disabled.");
      showToast("Browser push notifications disabled");
    } finally {
      setPushBusy(false);
    }
  };

  // Live poll active conversation
  const openConversation = useCallback(async (convId: string) => {
    const res = await fetch(`/api/messages?conversationId=${encodeURIComponent(convId)}`, { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setActiveConv(d.conversation);
    }
  }, []);

  useEffect(() => {
    if (tab !== "messages" || !activeConv?.id) return;
    const t = setInterval(() => openConversation(activeConv.id), 3500);
    return () => clearInterval(t);
  }, [tab, activeConv?.id, openConversation]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-black">Seller Sign In Required</h1>
        <Link href="/auth/login" className="inline-block bg-emerald-600 text-white font-bold px-6 py-3 rounded-xl text-sm">
          Sign In
        </Link>
      </div>
    );
  }

  if (!loading && !store) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <Store className="w-14 h-14 text-emerald-600 mx-auto" />
        <h1 className="text-2xl font-black">Open Your Free Store on DORKAR</h1>
        <p className="text-sm text-gray-500">You don&apos;t have a seller store yet. Create one for free in under 2 minutes!</p>
        <Link href="/sell" className="inline-block bg-orange-500 text-white font-bold px-6 py-3 rounded-xl text-sm">
          Open Free Store →
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      {store && (
        <div className="bg-emerald-900 text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-orange-400 uppercase">Seller Dashboard</span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${store.status === "APPROVED" ? "bg-emerald-600" : "bg-amber-500"}`}>
                {store.status}
              </span>
            </div>
            <h1 className="text-2xl font-black mt-0.5">{store.name}</h1>
            <p className="text-xs text-emerald-200">
              Store URL: <code>/store/{store.slug}</code>
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* Notification Bell & Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifDropdownOpen((v) => !v)}
                aria-label="Seller notifications"
                className="relative p-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white border border-emerald-700 transition-colors"
              >
                <Bell className="w-5 h-5" />
                {unreadNotifs > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-[#F97316] text-white text-[10px] font-black min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center shadow">
                    {unreadNotifs > 99 ? "99+" : unreadNotifs}
                  </span>
                )}
              </button>

              {notifDropdownOpen && (
                <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 bg-white text-[#171717] border border-[#E5E7EB] rounded-2xl shadow-2xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between bg-[#F8FAFC]">
                    <span className="font-bold text-xs">Notifications ({unreadNotifs} unread)</span>
                    <div className="flex items-center gap-3 text-[11px]">
                      {unreadNotifs > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="font-bold text-[#15803D] hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setNotifDropdownOpen(false);
                          setTab("notifications");
                        }}
                        className="font-semibold text-[#737373] hover:text-[#171717]"
                      >
                        View all
                      </button>
                    </div>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-gray-100">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-gray-500">No notifications yet.</div>
                    ) : (
                      notifications.slice(0, 8).map((n) => (
                        <div
                          key={n.id}
                          className={`p-3.5 text-xs transition-colors ${!n.isRead ? "bg-emerald-50/70" : "bg-white hover:bg-gray-50"}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => openNotification(n)}
                              className="text-left flex-1 min-w-0"
                            >
                              <div className="font-bold text-[#171717] flex items-center gap-1.5">
                                {!n.isRead && <span className="w-2 h-2 rounded-full bg-[#F97316] shrink-0" />}
                                <span className="truncate">{n.title}</span>
                              </div>
                              <p className="text-[#737373] mt-0.5 line-clamp-2">{n.message}</p>
                              <div className="text-[10px] text-gray-400 mt-1">
                                {new Date(n.createdAt).toLocaleString()}
                              </div>
                            </button>
                            {!n.isRead && (
                              <button
                                type="button"
                                onClick={() => markNotificationRead(n.id)}
                                className="text-[10px] font-bold text-[#15803D] hover:underline shrink-0"
                              >
                                Mark read
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {store.status === "APPROVED" && (
              <Link href={`/store/${store.slug}`} className="bg-white text-emerald-900 font-bold px-4 py-2 rounded-xl text-xs">
                View Public Store →
              </Link>
            )}
          </div>
        </div>
      )}

      {store && store.status !== "APPROVED" && (
        <div
          className={`rounded-xl p-4 text-xs font-semibold flex flex-wrap items-center justify-between gap-3 border ${
            store.status === "REJECTED" || store.status === "SUSPENDED"
              ? "bg-red-50 border-red-200 text-red-900"
              : "bg-amber-50 border-amber-200 text-amber-900"
          }`}
        >
          <div className="space-y-1">
            <div>
              {store.status === "REJECTED"
                ? "Your seller application was rejected by the admin. You cannot publish products."
                : store.status === "SUSPENDED"
                ? "Your store is currently suspended. You cannot publish products."
                : "Your store is pending admin approval. Once approved, you can publish products and receive customer orders!"}
            </div>
            {(store.status === "REJECTED" || store.status === "SUSPENDED") && store.rejectionReason && (
              <div className="text-[11px] font-normal text-red-800">
                <span className="font-bold">Reason:</span> {store.rejectionReason}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => loadAll()}
            className={`text-white px-3 py-1.5 rounded-lg font-bold shrink-0 ${
              store.status === "REJECTED" || store.status === "SUSPENDED"
                ? "bg-red-600 hover:bg-red-700"
                : "bg-amber-600 hover:bg-amber-700"
            }`}
          >
            Refresh Status
          </button>
        </div>
      )}

      {/* Responsive Sidebar + Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6 items-start">
        <aside className="min-w-0 w-full bg-white border border-[#E5E7EB] rounded-2xl p-2.5 lg:p-3 flex overflow-x-auto lg:flex-col gap-1.5 text-xs font-bold shadow-xs lg:sticky lg:top-24">
          {[
            { id: "overview", label: "Overview", icon: BarChart3 },
            { id: "products", label: "Products", icon: ShoppingBag },
            { id: "orders", label: "Orders", icon: Package },
            { id: "messages", label: `Messages${unreadMsgs > 0 ? ` (${unreadMsgs})` : ""}`, icon: MessageCircle },
            { id: "coupons", label: "Store Coupons", icon: Tag },
            { id: "earnings", label: "Earnings & Payouts", icon: Wallet },
            { id: "notifications", label: `Notifications${unreadNotifs > 0 ? ` (${unreadNotifs})` : ""}`, icon: Bell },
            { id: "settings", label: "Store & Shipping", icon: Settings },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as SellerTab)}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl whitespace-nowrap shrink-0 transition-colors text-left ${
                tab === t.id
                  ? "bg-[#15803D] text-white shadow-xs"
                  : "text-[#171717] hover:bg-neutral-100"
              }`}
            >
              <t.icon className="w-4 h-4 shrink-0" />
              <span>{t.label}</span>
            </button>
          ))}
        </aside>

        <div className="min-w-0 space-y-6">

      {/* OVERVIEW */}
      {tab === "overview" && stats && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-gray-200 rounded-2xl p-5">
              <div className="text-xs text-gray-500">Total Sales</div>
              <div className="text-2xl font-black text-emerald-700 mt-1">{formatBDT(stats.totalSales)}</div>
              <div className="text-[11px] text-gray-400">Commission: {formatBDT(stats.totalCommission)}</div>
            </div>
            <div className="bg-white border border-gray-200 rounded-2xl p-5">
              <div className="text-xs text-gray-500">Available Balance</div>
              <div className="text-2xl font-black text-gray-900 mt-1">{formatBDT(stats.availableBalance)}</div>
              <div className="text-[11px] text-gray-400">Pending: {formatBDT(stats.pendingEarnings)}</div>
            </div>
            <div className="bg-white border border-gray-200 rounded-2xl p-5">
              <div className="text-xs text-gray-500">Orders</div>
              <div className="text-2xl font-black text-gray-900 mt-1">{stats.totalOrders}</div>
              <div className="text-[11px] text-gray-400">Completed: {stats.completedOrders}</div>
            </div>
            <div className="bg-white border border-gray-200 rounded-2xl p-5">
              <div className="text-xs text-gray-500">Listed Products</div>
              <div className="text-2xl font-black text-gray-900 mt-1">{stats.totalProducts}</div>
            </div>
          </div>

          {lowStock.length > 0 && (
            <div className="bg-white border border-orange-200 rounded-2xl p-5 space-y-2 text-xs">
              <div className="font-bold text-orange-700 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" /> Low Stock Alerts
              </div>
              {lowStock.map((p) => (
                <div key={p.id} className="flex justify-between border-t pt-2">
                  <span>{p.name} ({p.sku})</span>
                  <span className="font-bold text-red-600">{p.stock} left</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PRODUCTS */}
      {tab === "products" && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const finalImages = Array.from(
                new Set([
                  ...pImages,
                  ...(pImg.trim() && (pImg.trim().startsWith("http://") || pImg.trim().startsWith("https://") || pImg.trim().startsWith("/api/media/")) ? [pImg.trim()] : []),
                ])
              );
              const res = await fetch("/api/seller/products", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  name: pName,
                  regularPrice: Number(pRegPrice),
                  discountPrice: pDiscPrice ? Number(pDiscPrice) : null,
                  stock: Number(pStock),
                  unit: pUnit,
                  categoryId: pCatId,
                  images: finalImages.length > 0 ? finalImages : undefined,
                  description: pDesc || pName,
                }),
              });
              const d = await res.json();
              if (!res.ok) showToast(d.error || "Failed to publish product", "error");
              else {
                showToast("Product published!");
                setPName("");
                setPRegPrice("");
                setPDiscPrice("");
                setPImg("");
                setPImages([]);
                setPImgError(null);
                setPDesc("");
                loadAll();
              }
            }}
            className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4 text-xs"
          >
            <h2 className="font-bold text-base flex items-center gap-1.5"><Plus className="w-4 h-4 text-[#16A34A]" /> Add Product to Your Store</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <input required placeholder="Product Name *" value={pName} onChange={(e) => setPName(e.target.value)} className="px-3 py-2 border rounded-xl col-span-2" />
              <input required type="number" placeholder="Regular Price (৳) *" value={pRegPrice} onChange={(e) => setPRegPrice(e.target.value)} className="px-3 py-2 border rounded-xl" />
              <input type="number" placeholder="Sale Price (৳)" value={pDiscPrice} onChange={(e) => setPDiscPrice(e.target.value)} className="px-3 py-2 border rounded-xl" />
              <input required type="number" placeholder="Stock *" value={pStock} onChange={(e) => setPStock(e.target.value)} className="px-3 py-2 border rounded-xl" />
              <input placeholder="Unit (e.g. 1 kg)" value={pUnit} onChange={(e) => setPUnit(e.target.value)} className="px-3 py-2 border rounded-xl" />
              <select value={pCatId} onChange={(e) => setPCatId(e.target.value)} className="px-3 py-2 border rounded-xl bg-white col-span-2">
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>

            {/* Image URL + Direct Upload + Preview */}
            <div className="space-y-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
              <div className="font-bold text-slate-800">Product Images (Upload from Device or Paste Image URL)</div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="url"
                  placeholder="https://example.com/product.jpg"
                  value={pImg}
                  onChange={(e) => {
                    setPImg(e.target.value);
                    setPImgError(null);
                  }}
                  className="flex-1 min-w-[200px] px-3 py-2 border border-slate-200 rounded-xl bg-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    const url = pImg.trim();
                    if (!url) return;
                    if (!url.startsWith("http://") && !url.startsWith("https://") && !url.startsWith("/api/media/")) {
                      setPImgError("Please enter a valid http:// or https:// image URL.");
                      return;
                    }
                    if (!pImages.includes(url)) setPImages((prev) => [...prev, url]);
                    setPImg("");
                    setPImgError(null);
                  }}
                  className="bg-slate-800 hover:bg-slate-900 text-white px-3.5 py-2 rounded-xl font-bold"
                >
                  Add URL
                </button>
                <label className={`cursor-pointer px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5 text-white ${pImgUploading ? "bg-slate-400" : "bg-[#16A34A] hover:bg-[#166534]"}`}>
                  <Upload className="w-3.5 h-3.5" />
                  <span>{pImgUploading ? "Uploading..." : "Upload Image"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={pImgUploading}
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (!f) return;
                      setPImgError(null);
                      setPImgUploading(true);
                      try {
                        const fd = new FormData();
                        fd.append("file", f);
                        const r = await fetch("/api/upload", { method: "POST", body: fd });
                        const d = await r.json();
                        if (r.ok && d.url) {
                          setPImages((prev) => (prev.includes(d.url) ? prev : [...prev, d.url]));
                          showToast("Image uploaded!");
                        } else {
                          setPImgError(d.error || "Upload failed");
                          showToast(d.error || "Upload failed", "error");
                        }
                      } catch {
                        setPImgError("Network error during upload.");
                      } finally {
                        setPImgUploading(false);
                      }
                    }}
                  />
                </label>
              </div>
              {pImgError && <p className="text-red-600 font-semibold">{pImgError}</p>}

              {pImages.length > 0 && (
                <div className="flex flex-wrap gap-3 pt-1">
                  {pImages.map((url, idx) => (
                    <div key={url + idx} className="relative bg-white border border-slate-200 rounded-xl p-1.5 w-24 space-y-1">
                      <img
                        src={url}
                        alt={`Preview ${idx + 1}`}
                        onError={() => setPImgError("One of the image URLs could not be loaded. Check the URL or upload a file.")}
                        className="w-20 h-20 object-contain mx-auto rounded"
                      />
                      <div className="flex justify-between gap-1 text-[10px] font-bold">
                        <label className="cursor-pointer text-[#16A34A] hover:underline">
                          Replace
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              e.target.value = "";
                              if (!f) return;
                              setPImgUploading(true);
                              try {
                                const fd = new FormData();
                                fd.append("file", f);
                                const r = await fetch("/api/upload", { method: "POST", body: fd });
                                const d = await r.json();
                                if (r.ok && d.url) {
                                  setPImages((prev) => prev.map((item, i) => (i === idx ? d.url : item)));
                                  showToast("Image replaced!");
                                } else showToast(d.error || "Replace failed", "error");
                              } finally {
                                setPImgUploading(false);
                              }
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setPImages((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <textarea rows={2} placeholder="Product description" value={pDesc} onChange={(e) => setPDesc(e.target.value)} className="w-full px-3 py-2 border rounded-xl" />
            <button type="submit" disabled={pImgUploading} className="bg-[#16A34A] hover:bg-[#166534] disabled:bg-slate-400 text-white font-bold px-5 py-2.5 rounded-xl">
              Publish Product
            </button>
          </form>

          <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto text-xs">
            <table className="w-full text-left">
              <thead className="bg-gray-50 uppercase text-gray-600">
                <tr>
                  <th className="p-3">Product</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Price</th>
                  <th className="p-3">Stock</th>
                  <th className="p-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {products.map((p) => (
                  <tr key={p.id} className={!p.isActive ? "bg-gray-50/70 opacity-75" : ""}>
                    <td className="p-3 font-bold flex items-center gap-2.5">
                      <img src={p.images?.[0] || "/images/products/aci-pure-miniket-rice-5kg.svg"} alt={p.name} className="w-9 h-9 rounded-lg object-contain bg-slate-50 border p-0.5 shrink-0" />
                      <div>
                        <span>{p.name}</span>
                        {!p.isActive && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-gray-200 text-gray-700 font-bold text-[10px]">
                            Archived
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-3">{p.category?.name}</td>
                    <td className="p-3">{formatBDT(p.discountPrice ?? p.regularPrice)}</td>
                    <td className="p-3">{p.stock}</td>
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() => setSellerDeleteTarget({ id: p.id, name: p.name })}
                        className="text-red-500 hover:text-red-700"
                        aria-label={`Delete ${p.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {sellerDeleteTarget && (
            <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 text-xs shadow-2xl">
                <h3 className="text-base font-black text-gray-900">Delete Product</h3>
                <p className="text-gray-600 leading-relaxed">
                  Are you sure you want to delete <strong>{sellerDeleteTarget.name}</strong>? If this product is linked to existing orders, it will be safely archived and removed from sale while keeping order history intact.
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={sellerDeleteBusy}
                    onClick={() => setSellerDeleteTarget(null)}
                    className="px-4 py-2 rounded-xl border border-gray-200 font-bold text-gray-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={sellerDeleteBusy}
                    onClick={async () => {
                      setSellerDeleteBusy(true);
                      try {
                        const res = await fetch(`/api/seller/products?id=${sellerDeleteTarget.id}`, {
                          method: "DELETE",
                        });
                        const d = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          showToast(d.error || "Failed to delete product.", "error");
                        } else {
                          showToast(d.message || "Product deleted.");
                          setSellerDeleteTarget(null);
                          loadAll();
                        }
                      } finally {
                        setSellerDeleteBusy(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold"
                  >
                    {sellerDeleteBusy ? "Deleting..." : "Confirm Delete"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ORDERS */}
      {tab === "orders" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "ALL", label: "All Orders" },
                { id: "DELIVERED", label: "Delivered" },
                { id: "AWAITING", label: "Awaiting Confirmation" },
                { id: "CUSTOMER_CONFIRMED", label: "Customer Confirmed" },
                { id: "SELLER_CONFIRMED", label: "Seller Phone Confirmed" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSellerOrderFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  sellerOrderFilter === f.id
                    ? "bg-gray-900 text-white border-gray-900"
                    : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto text-xs">
            <table className="w-full text-left">
              <thead className="bg-gray-50 uppercase text-gray-600">
                <tr>
                  <th className="p-3">Order #</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Total</th>
                  <th className="p-3">Delivery Status</th>
                  <th className="p-3">Delivery Confirmation</th>
                  <th className="p-3">Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {orders
                  .filter((o) => {
                    if (sellerOrderFilter === "DELIVERED") return o.status === "DELIVERED";
                    if (sellerOrderFilter === "AWAITING") {
                      return o.status === "DELIVERED" && (!o.deliveryConfirmationStatus || o.deliveryConfirmationStatus === "PENDING");
                    }
                    if (sellerOrderFilter === "CUSTOMER_CONFIRMED") return o.deliveryConfirmationStatus === "CUSTOMER_CONFIRMED";
                    if (sellerOrderFilter === "SELLER_CONFIRMED") return o.deliveryConfirmationStatus === "SELLER_CONFIRMED";
                    return true;
                  })
                  .map((o) => (
                    <tr key={o.id} className={highlightedOrderId === o.id ? "bg-amber-50 ring-2 ring-inset ring-[#F97316]" : ""}>
                      <td className="p-3 font-bold">{o.orderNumber}</td>
                      <td className="p-3">
                        <div className="font-semibold text-gray-900">{o.customerName}</div>
                        <div className="text-gray-500">{o.customerPhone}</div>
                      </td>
                      <td className="p-3 font-bold text-emerald-700">{formatBDT(o.totalAmount)}</td>
                      <td className="p-3">
                        <select
                          value={o.status}
                          onChange={async (e) => {
                            const res = await fetch("/api/seller/orders", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ orderId: o.id, status: e.target.value }),
                            });
                            const d = await res.json().catch(() => ({}));
                            if (!res.ok) {
                              showToast(d.error || "Status update failed", "error");
                            } else {
                              showToast("Order status updated!");
                              loadAll();
                            }
                          }}
                          className="px-2 py-1 border rounded-lg bg-white font-semibold"
                        >
                          {["PENDING", "CONFIRMED", "PROCESSING", "PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"].map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3 space-y-1">
                        {o.status !== "DELIVERED" ? (
                          <span className="text-gray-400">Not delivered yet</span>
                        ) : !o.deliveryConfirmationStatus || o.deliveryConfirmationStatus === "PENDING" ? (
                          <div className="space-y-1.5">
                            <span className="inline-block px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                              Waiting for Customer Confirmation
                            </span>
                            <div>
                              <button
                                type="button"
                                onClick={() => {
                                  setPhoneVerbalChecked(false);
                                  setPhoneCallNote("");
                                  setPhoneConfirmOrder(o);
                                }}
                                className="bg-[#15803D] hover:bg-[#166534] text-white font-bold px-2.5 py-1 rounded-lg text-[11px]"
                              >
                                Confirm Delivery by Phone
                              </button>
                            </div>
                          </div>
                        ) : o.deliveryConfirmationStatus === "CUSTOMER_CONFIRMED" ? (
                          <div className="space-y-0.5">
                            <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-100 text-[#15803D] font-bold text-[10px]">
                              Customer Confirmed
                            </span>
                            <div className="text-[10px] text-gray-500">
                              Website • {o.deliveryConfirmedAt ? new Date(o.deliveryConfirmedAt).toLocaleString() : ""}
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <span className="inline-block px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold text-[10px]">
                              Confirmed by Seller (Phone Verification)
                            </span>
                            <div className="text-[10px] text-gray-500">
                              Phone • {o.deliveryConfirmedAt ? new Date(o.deliveryConfirmedAt).toLocaleString() : ""}
                            </div>
                            {o.sellerCallNote && (
                              <div className="text-[10px] text-gray-600 italic">Note: {o.sellerCallNote}</div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="p-3">
                        <Link href={`/orders/${o.orderNumber}/invoice`} className="text-emerald-700 font-bold flex items-center gap-1">
                          <FileText className="w-3.5 h-3.5" /> Invoice
                        </Link>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {phoneConfirmOrder && (
            <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!phoneVerbalChecked) {
                    showToast("Please check the verbal confirmation checkbox.", "error");
                    return;
                  }
                  setPhoneConfirmBusy(true);
                  try {
                    const res = await fetch("/api/seller/orders", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        orderId: phoneConfirmOrder.id,
                        action: "CONFIRM_DELIVERY_PHONE",
                        verbalConfirmed: true,
                        callNote: phoneCallNote.trim() || undefined,
                      }),
                    });
                    const d = await res.json().catch(() => ({}));
                    if (!res.ok) {
                      showToast(d.error || "Confirmation failed", "error");
                    } else {
                      showToast(d.message || "Delivery confirmed by phone!");
                      setPhoneConfirmOrder(null);
                      loadAll();
                    }
                  } finally {
                    setPhoneConfirmBusy(false);
                  }
                }}
                className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 text-xs shadow-2xl"
              >
                <h3 className="text-base font-black text-gray-900">Confirm Delivery by Phone</h3>
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-1">
                  <div><span className="font-bold text-gray-600">Order:</span> {phoneConfirmOrder.orderNumber}</div>
                  <div><span className="font-bold text-gray-600">Customer:</span> {phoneConfirmOrder.customerName}</div>
                  <div><span className="font-bold text-gray-600">Phone:</span> <strong className="text-[#15803D]">{phoneConfirmOrder.customerPhone}</strong></div>
                </div>
                <label className="flex items-start gap-2 cursor-pointer font-semibold text-gray-800">
                  <input
                    type="checkbox"
                    checked={phoneVerbalChecked}
                    onChange={(e) => setPhoneVerbalChecked(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>I contacted the customer by phone and the customer confirmed receiving the product.</span>
                </label>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Optional Call Note</label>
                  <textarea
                    rows={2}
                    value={phoneCallNote}
                    onChange={(e) => setPhoneCallNote(e.target.value)}
                    placeholder="e.g., Spoke with customer at 3:15 PM, confirmed parcel received in good condition."
                    className="w-full border border-gray-300 rounded-xl p-2.5"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={phoneConfirmBusy}
                    onClick={() => setPhoneConfirmOrder(null)}
                    className="px-4 py-2 rounded-xl border border-gray-200 font-bold text-gray-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!phoneVerbalChecked || phoneConfirmBusy}
                    className="px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] disabled:bg-gray-300 text-white font-bold"
                  >
                    {phoneConfirmBusy ? "Saving..." : "Confirm Delivery"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* MESSAGES */}
      {tab === "messages" && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 bg-white border border-gray-200 rounded-2xl overflow-hidden min-h-[420px]">
          <div className="md:col-span-4 border-r border-gray-200 divide-y">
            {conversations.length === 0 ? (
              <div className="p-6 text-xs text-gray-500">No customer messages yet.</div>
            ) : (
              conversations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => openConversation(c.id)}
                  className={`w-full text-left p-4 hover:bg-emerald-50 ${activeConv?.id === c.id ? "bg-emerald-50" : ""}`}
                >
                  <div className="flex justify-between items-center">
                    <strong className="text-sm">{c.customer.name}</strong>
                    {c.sellerUnread > 0 && (
                      <span className="bg-orange-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                        {c.sellerUnread}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 truncate mt-1">{c.lastMessage}</p>
                </button>
              ))
            )}
          </div>
          <div className="md:col-span-8 flex flex-col">
            {!activeConv ? (
              <div className="flex-1 flex items-center justify-center text-xs text-gray-400">
                Select a conversation to reply
              </div>
            ) : (
              <>
                <div className="p-4 border-b font-bold text-sm">{activeConv.customer.name}</div>
                <div className="flex-1 p-4 space-y-3 overflow-y-auto bg-gray-50 max-h-80">
                  {activeConv.messages.map((m: any) => {
                    const mine = m.senderId === user.id;
                    return (
                      <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                        <div className={`px-3.5 py-2 rounded-2xl text-xs max-w-[75%] ${mine ? "bg-emerald-600 text-white" : "bg-white border"}`}>
                          {m.imageUrl && <img src={m.imageUrl} alt="" className="max-h-32 rounded mb-1" />}
                          {m.text}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!replyText.trim()) return;
                    await fetch("/api/messages", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ conversationId: activeConv.id, text: replyText }),
                    });
                    setReplyText("");
                    openConversation(activeConv.id);
                  }}
                  className="p-3 border-t flex gap-2"
                >
                  <input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Type reply..."
                    className="flex-1 px-3 py-2 border rounded-xl text-xs"
                  />
                  <button type="submit" className="bg-emerald-600 text-white px-4 rounded-xl">
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* COUPONS */}
      {tab === "coupons" && (
        <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4 text-xs">
          <h2 className="font-bold text-base">Store-Specific Coupons</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await fetch("/api/seller/coupons", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ code: scCode, discountType: "PERCENTAGE", discountValue: Number(scVal), minOrderAmount: Number(scMin) }),
              });
              const d = await res.json();
              if (!res.ok) showToast(d.error, "error");
              else {
                showToast("Store coupon created!");
                setScCode("");
                loadAll();
              }
            }}
            className="grid grid-cols-2 sm:grid-cols-4 gap-2"
          >
            <input required placeholder="CODE (e.g. SAHIL10)" value={scCode} onChange={(e) => setScCode(e.target.value)} className="px-3 py-2 border rounded-xl uppercase" />
            <input required type="number" placeholder="% Off" value={scVal} onChange={(e) => setScVal(e.target.value)} className="px-3 py-2 border rounded-xl" />
            <input required type="number" placeholder="Min Order (৳)" value={scMin} onChange={(e) => setScMin(e.target.value)} className="px-3 py-2 border rounded-xl" />
            <button type="submit" className="bg-emerald-600 text-white font-bold rounded-xl">Create Coupon</button>
          </form>
          <div className="divide-y">
            {sellerCoupons.map((c) => (
              <div key={c.id} className="py-2.5 flex justify-between items-center">
                <span><strong>{c.code}</strong> — {c.discountValue}% off (Min ৳{c.minOrderAmount})</span>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/seller/coupons?id=${c.id}`, { method: "DELETE" });
                    loadAll();
                  }}
                  className="text-red-500"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* EARNINGS & WITHDRAWALS */}
      {tab === "earnings" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          <div className="lg:col-span-7 bg-white border border-gray-200 rounded-2xl p-5 space-y-3">
            <h2 className="font-bold text-base">Earnings Ledger</h2>
            <div className="divide-y">
              {transactions.map((t) => (
                <div key={t.id} className="py-2.5 flex justify-between">
                  <div>
                    <strong>{t.order?.orderNumber}</strong> ({t.status})
                    <div className="text-gray-400">Gross: {formatBDT(t.grossAmount)} • Commission: {formatBDT(t.commissionAmount)}</div>
                  </div>
                  <strong className="text-emerald-700">{formatBDT(t.netAmount)}</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await fetch("/api/seller/withdrawals", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ amount: Number(wAmount), method: wMethod, accountInfo: wAccount }),
                });
                const d = await res.json();
                if (!res.ok) showToast(d.error, "error");
                else {
                  showToast("Withdrawal requested!");
                  setWAmount("");
                  setWAccount("");
                  loadAll();
                }
              }}
              className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3"
            >
              <h2 className="font-bold text-base">Request Withdrawal</h2>
              <input required type="number" placeholder="Amount (৳)" value={wAmount} onChange={(e) => setWAmount(e.target.value)} className="w-full px-3 py-2 border rounded-xl" />
              <select value={wMethod} onChange={(e) => setWMethod(e.target.value)} className="w-full px-3 py-2 border rounded-xl bg-white">
                <option value="BKASH">bKash</option>
                <option value="NAGAD">Nagad</option>
                <option value="ROCKET">Rocket</option>
                <option value="BANK">Bank Transfer</option>
              </select>
              <input required placeholder="Account / Mobile Number" value={wAccount} onChange={(e) => setWAccount(e.target.value)} className="w-full px-3 py-2 border rounded-xl" />
              <button type="submit" className="w-full bg-orange-500 text-white font-bold py-2.5 rounded-xl">
                Submit Request
              </button>
            </form>

            <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-2">
              <h3 className="font-bold">Withdrawal History</h3>
              {withdrawals.map((w) => (
                <div key={w.id} className="flex justify-between border-t pt-2">
                  <span>{w.method} ({w.accountInfo})</span>
                  <span><strong>{formatBDT(w.amount)}</strong> • {w.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* NOTIFICATIONS */}
      {tab === "notifications" && (
        <div className="space-y-4 text-xs">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-[#171717]">Notification History</h2>
              <p className="text-[#737373]">Real-time order updates and store alerts ({unreadNotifs} unread)</p>
            </div>
            {unreadNotifs > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="bg-[#15803D] hover:bg-[#166534] text-white font-bold px-4 py-2 rounded-xl transition-colors"
              >
                Mark All as Read
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center text-gray-500">
              No notifications yet. You will be alerted here in real time when customers place orders.
            </div>
          ) : (
            <div className="space-y-2.5">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`border rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                    !n.isRead
                      ? "bg-emerald-50/70 border-emerald-200"
                      : "bg-white border-[#E5E7EB]"
                  }`}
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {!n.isRead && (
                        <span className="px-2 py-0.5 rounded-full bg-[#F97316] text-white text-[10px] font-bold">
                          NEW
                        </span>
                      )}
                      <strong className="text-sm text-[#171717]">{n.title}</strong>
                    </div>
                    <p className="text-[#737373]">{n.message}</p>
                    <div className="text-[11px] text-gray-400">
                      {new Date(n.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => markNotificationRead(n.id)}
                        className="px-3 py-1.5 rounded-lg border border-emerald-200 bg-white text-[#15803D] font-bold hover:bg-emerald-50"
                      >
                        Mark as Read
                      </button>
                    )}
                    {(n.orderId || n.link) && (
                      <button
                        type="button"
                        onClick={() => openNotification(n)}
                        className="px-3 py-1.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white font-bold"
                      >
                        View Order →
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* STORE & SHIPPING SETTINGS */}
      {tab === "settings" && (
        <div className="space-y-6 max-w-2xl">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-base text-[#171717]">Browser Push Notifications</h2>
                <p className="text-[#737373] mt-0.5">
                  Receive instant desktop/mobile browser alerts even when your seller tab is in the background.
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full font-bold text-[11px] ${
                  pushSubscribed ? "bg-emerald-100 text-[#15803D]" : "bg-gray-100 text-gray-600"
                }`}
              >
                {pushSubscribed ? "Active on this account" : "Disabled"}
              </span>
            </div>

            {pushStatusMsg && (
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-[#171717] font-medium">
                {pushStatusMsg}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {!pushSubscribed ? (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={handleEnablePush}
                  className="bg-[#15803D] hover:bg-[#166534] disabled:opacity-60 text-white font-bold px-4 py-2 rounded-xl transition-colors"
                >
                  {pushBusy ? "Enabling..." : "Enable Notifications"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={handleDisablePush}
                  className="bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-bold px-4 py-2 rounded-xl transition-colors"
                >
                  {pushBusy ? "Disabling..." : "Disable Notifications"}
                </button>
              )}
            </div>

            {!pushConfigured && (
              <p className="text-[11px] text-amber-700">
                Note: Server VAPID keys (<code>NEXT_PUBLIC_VAPID_PUBLIC_KEY</code>, <code>VAPID_PRIVATE_KEY</code>, <code>VAPID_SUBJECT</code>) must be configured in the environment to deliver Web Push.
              </p>
            )}
          </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await fetch("/api/seller/store", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                name: sName,
                description: sDesc,
                policies: sPolicies,
                shippingFee: Number(sShipFee),
                freeShippingMin: Number(sFreeMin),
                codEnabled: sCod,
              }),
            });
            if (res.ok) {
              showToast("Store settings saved!");
              loadAll();
            }
          }}
          className="bg-white border border-gray-200 rounded-2xl p-6 max-w-2xl space-y-4 text-xs"
        >
          <h2 className="font-bold text-base">Store Customization &amp; Shipping</h2>
          <input value={sName} onChange={(e) => setSName(e.target.value)} placeholder="Store Name" className="w-full px-3 py-2 border rounded-xl" />
          <textarea rows={3} value={sDesc} onChange={(e) => setSDesc(e.target.value)} placeholder="Description" className="w-full px-3 py-2 border rounded-xl" />
          <textarea rows={2} value={sPolicies} onChange={(e) => setSPolicies(e.target.value)} placeholder="Return & Shipping Policies" className="w-full px-3 py-2 border rounded-xl" />
          <div className="grid grid-cols-2 gap-3">
            <input type="number" value={sShipFee} onChange={(e) => setSShipFee(e.target.value)} placeholder="Shipping Fee (৳)" className="px-3 py-2 border rounded-xl" />
            <input type="number" value={sFreeMin} onChange={(e) => setSFreeMin(e.target.value)} placeholder="Free Shipping Min (৳)" className="px-3 py-2 border rounded-xl" />
          </div>
          <label className="flex items-center gap-2 font-bold">
            <input type="checkbox" checked={sCod} onChange={(e) => setSCod(e.target.checked)} />
            Enable Cash on Delivery (COD) for this store
          </label>
          <button type="submit" className="bg-[#15803D] hover:bg-[#166534] text-white font-bold px-6 py-2.5 rounded-xl transition-colors">
            Save Store Settings
          </button>
        </form>
        </div>
      )}
        </div>
      </div>
    </div>
  );
}

export default function SellerDashboardPage() {
  return (
    <Suspense fallback={<div className="max-w-7xl mx-auto px-4 py-10">Loading seller dashboard...</div>}>
      <SellerDashboardInner />
    </Suspense>
  );
}
