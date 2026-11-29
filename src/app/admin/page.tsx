"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BarChart3,
  ClipboardList,
  Clock,
  CreditCard,
  Download,
  FileText,
  Image as ImageIcon,
  Layers,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
  Truck,
  Upload,
  Users,
  Wallet,
  Zap,
} from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { formatBDT } from "@/lib/format";

type AdminTab =
  | "overview"
  | "sellers"
  | "products"
  | "purchases"
  | "orders"
  | "couriers"
  | "payments"
  | "withdrawals"
  | "returns"
  | "disputes"
  | "categories"
  | "marketing"
  | "delivery"
  | "slots"
  | "customers"
  | "users"
  | "settings";

const ORDER_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
  "RETURNED",
  "REFUNDED",
];

const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN", "MANAGER", "ORDER_MANAGER", "PRODUCT_MANAGER", "SUPPORT_STAFF"];

export default function AdminDashboardPage() {
  const { user, showToast } = useStore();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [loading, setLoading] = useState(true);

  // Analytics
  const [analytics, setAnalytics] = useState<{
    totalSales: number;
    todaySales: number;
    monthlySales: number;
    totalOrders: number;
    pendingOrders: number;
    deliveredOrders: number;
    cancelledOrders: number;
    totalCustomers: number;
    totalProducts: number;
    codReconciliation: { expected: number; collected: number; pending: number; totalParcels: number; returnedParcels: number };
    topProducts: { id: string; name: string; soldCount: number; stock: number }[];
    lowStockProducts: { id: string; name: string; sku: string; stock: number }[];
    recentOrders: { id: string; orderNumber: string; customerName: string; totalAmount: number; status: string }[];
    revenueChart: { date: string; label: string; revenue: number }[];
  } | null>(null);

  // Data lists
  const [products, setProducts] = useState<any[]>([]);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [deleteConfirm, setDeleteConfirm] = useState<{ ids: string[]; label: string } | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [orders, setOrders] = useState<any[]>([]);
  const [adminOrderConfirmFilter, setAdminOrderConfirmFilter] = useState<"ALL" | "DELIVERED" | "AWAITING" | "CUSTOMER_CONFIRMED" | "SELLER_CONFIRMED">("ALL");
  const [shipments, setShipments] = useState<any[]>([]);
  const [courierProviders, setCourierProviders] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [returnsList, setReturnsList] = useState<any[]>([]);
  const [sellersList, setSellersList] = useState<any[]>([]);
  const [sellerFilter, setSellerFilter] = useState<"ALL" | "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED">("ALL");
  const [selectedSeller, setSelectedSeller] = useState<any | null>(null);
  const [reasonModal, setReasonModal] = useState<{ store: any; action: "REJECTED" | "SUSPENDED" } | null>(null);
  const [actionReason, setActionReason] = useState("");
  const [sellerActionLoading, setSellerActionLoading] = useState(false);
  const [withdrawalsList, setWithdrawalsList] = useState<any[]>([]);
  const [disputesList, setDisputesList] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [purchasesList, setPurchasesList] = useState<any[]>([]);
  const [suppliersList, setSuppliersList] = useState<any[]>([]);
  const [slotsList, setSlotsList] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);

  // Purchase / Supplier / Slot forms
  const [supName, setSupName] = useState("");
  const [supPhone, setSupPhone] = useState("");
  const [purSupId, setPurSupId] = useState("");
  const [purProdId, setPurProdId] = useState("");
  const [purQty, setPurQty] = useState("10");
  const [purCost, setPurCost] = useState("100");
  const [slotName, setSlotName] = useState("");
  const [slotStart, setSlotStart] = useState("09:00 AM");
  const [slotEnd, setSlotEnd] = useState("12:00 PM");
  const [slotMax, setSlotMax] = useState("50");
  const [brands, setBrands] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [banners, setBanners] = useState<any[]>([]);
  const [flashSales, setFlashSales] = useState<any[]>([]);
  const [areas, setAreas] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [settings, setSettings] = useState<Record<string, any>>({});

  // Product Form
  const [pName, setPName] = useState("");
  const [pNameBn, setPNameBn] = useState("");
  const [pSku, setPSku] = useState("");
  const [pRegPrice, setPRegPrice] = useState("");
  const [pDiscPrice, setPDiscPrice] = useState("");
  const [pStock, setPStock] = useState("50");
  const [pUnit, setPUnit] = useState("1 kg");
  const [pCatId, setPCatId] = useState("");
  const [pBrandId, setPBrandId] = useState("");
  const [pImageUrl, setPImageUrl] = useState("");
  const [pDesc, setPDesc] = useState("");
  const [csvText, setCsvText] = useState("");

  // Category / Brand / Coupon / Banner / Area forms
  const [catName, setCatName] = useState("");
  const [catNameBn, setCatNameBn] = useState("");
  const [brandName, setBrandName] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [couponVal, setCouponVal] = useState("10");
  const [couponMin, setCouponMin] = useState("500");
  const [bannerTitle, setBannerTitle] = useState("");
  const [bannerSub, setBannerSub] = useState("");
  const [bannerImg, setBannerImg] = useState("/images/banners/hero-fresh-grocery.svg");
  const [areaDist, setAreaDist] = useState("Dhaka");
  const [areaName, setAreaName] = useState("");
  const [areaFee, setAreaFee] = useState("60");
  const [areaFreeMin, setAreaFreeMin] = useState("1500");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [anRes, pRes, oRes, cRes, bRes, cpRes, bnRes, fsRes, arRes, cuRes, stRes, crRes, txRes, rtRes, slRes, wdRes, dpRes, prRes, dsRes, usRes] = await Promise.all([
        fetch("/api/admin/analytics"),
        fetch("/api/admin/products"),
        fetch("/api/admin/orders"),
        fetch("/api/admin/categories"),
        fetch("/api/admin/brands"),
        fetch("/api/admin/coupons"),
        fetch("/api/admin/banners"),
        fetch("/api/admin/flash-sales"),
        fetch("/api/admin/delivery-areas"),
        fetch("/api/admin/customers"),
        fetch("/api/admin/settings"),
        fetch("/api/admin/couriers"),
        fetch("/api/admin/payments/refund"),
        fetch("/api/returns"),
        fetch("/api/admin/sellers"),
        fetch("/api/admin/withdrawals"),
        fetch("/api/admin/disputes"),
        fetch("/api/admin/purchases"),
        fetch("/api/admin/delivery-slots"),
        fetch("/api/admin/users"),
      ]);
      if (anRes.ok) setAnalytics(await anRes.json());
      if (pRes.ok) {
        const pr = (await pRes.json()).products || [];
        setProducts(pr);
        if (pr[0]) setPurProdId((v) => v || pr[0].id);
      }
      if (oRes.ok) setOrders((await oRes.json()).orders || []);
      if (crRes.ok) {
        const cd = await crRes.json();
        setShipments(cd.shipments || []);
        setCourierProviders(cd.providers || []);
      }
      if (txRes.ok) setTransactions((await txRes.json()).transactions || []);
      if (rtRes.ok) setReturnsList((await rtRes.json()).returns || []);
      if (slRes.ok) setSellersList((await slRes.json()).stores || []);
      if (wdRes.ok) setWithdrawalsList((await wdRes.json()).withdrawals || []);
      if (dpRes.ok) {
        const dd = await dpRes.json();
        setDisputesList(dd.disputes || []);
        setAuditLogs(dd.auditLogs || []);
      }
      if (prRes.ok) {
        const pd = await prRes.json();
        setPurchasesList(pd.purchases || []);
        setSuppliersList(pd.suppliers || []);
        if (pd.suppliers?.[0]) setPurSupId((v) => v || pd.suppliers[0].id);
      }
      if (dsRes.ok) setSlotsList((await dsRes.json()).slots || []);
      if (usRes.ok) setUsersList((await usRes.json()).users || []);
      if (cRes.ok) {
        const cats = (await cRes.json()).categories || [];
        setCategories(cats);
        if (cats[0]) setPCatId((v) => v || cats[0].id);
      }
      if (bRes.ok) setBrands((await bRes.json()).brands || []);
      if (cpRes.ok) setCoupons((await cpRes.json()).coupons || []);
      if (bnRes.ok) setBanners((await bnRes.json()).banners || []);
      if (fsRes.ok) setFlashSales((await fsRes.json()).flashSales || []);
      if (arRes.ok) setAreas((await arRes.json()).areas || []);
      if (cuRes.ok) setCustomers((await cuRes.json()).customers || []);
      if (stRes.ok) setSettings((await stRes.json()).settings || {});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && ADMIN_ROLES.includes(user.role)) {
      loadAll();
    } else {
      setLoading(false);
    }
  }, [user, loadAll]);

  if (!user || !ADMIN_ROLES.includes(user.role)) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-black text-gray-900">Admin Access Required</h1>
        <p className="text-sm text-gray-500">
          Please sign in with an authorized Admin account to access the DORKAR Admin Control Center.
        </p>
        <Link href="/auth/login" className="inline-block bg-emerald-600 text-white font-bold px-6 py-3 rounded-xl text-sm">
          Go to Sign In
        </Link>
      </div>
    );
  }

  const handleImageUpload = async (file: File, onUrl: (url: string) => void) => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok && data.url) {
      onUrl(data.url);
      showToast("Image uploaded!");
    } else {
      showToast(data.error || "Upload failed", "error");
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: pName,
        nameBn: pNameBn,
        sku: pSku || undefined,
        regularPrice: Number(pRegPrice),
        discountPrice: pDiscPrice ? Number(pDiscPrice) : null,
        stock: Number(pStock),
        unit: pUnit,
        categoryId: pCatId,
        brandId: pBrandId || null,
        images: pImageUrl ? [pImageUrl] : undefined,
        description: pDesc || pName,
        isNewArrival: true,
      }),
    });
    if (res.ok) {
      showToast("Product created!");
      setPName("");
      setPNameBn("");
      setPSku("");
      setPRegPrice("");
      setPDiscPrice("");
      setPDesc("");
      loadAll();
    } else {
      showToast("Failed to create product", "error");
    }
  };

  const handleBulkCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/products/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csvText }),
    });
    const data = await res.json();
    if (res.ok) {
      showToast(data.message);
      setCsvText("");
      loadAll();
    } else {
      showToast(data.error || "Bulk upload failed", "error");
    }
  };

  const handleQuickStock = async (id: string, stock: number) => {
    await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, stock }),
    });
    showToast("Stock updated");
    loadAll();
  };

  const handleUpdateOrderStatus = async (orderId: string, status: string) => {
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, status }),
    });
    if (res.ok) {
      showToast(`Order updated to ${status}`);
      loadAll();
    }
  };

  const handleSaveSetting = async (key: string, value: unknown) => {
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value }),
    });
    if (res.ok) showToast(`Saved ${key} settings`);
  };

  const handleSellerStatusAction = async (
    storeId: string,
    status: "APPROVED" | "REJECTED" | "SUSPENDED" | "PENDING",
    reason?: string
  ) => {
    setSellerActionLoading(true);
    try {
      const res = await fetch("/api/admin/sellers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId,
          status,
          ...(status === "APPROVED" ? { isVerified: true } : {}),
          ...(reason ? { reason } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Failed to update seller status", "error");
        return;
      }
      showToast(
        status === "APPROVED"
          ? "Seller approved!"
          : status === "REJECTED"
          ? "Seller rejected."
          : status === "SUSPENDED"
          ? "Seller suspended."
          : `Seller updated to ${status}`
      );
      setReasonModal(null);
      setActionReason("");
      if (selectedSeller?.id === storeId && data.store) {
        setSelectedSeller(data.store);
      }
      await loadAll();
    } finally {
      setSellerActionLoading(false);
    }
  };

  const maxRev = Math.max(1, ...(analytics?.revenueChart.map((r) => r.revenue) || [1]));

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Header */}
      <div className="bg-gray-900 text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-orange-400 uppercase tracking-widest">দরকার • Admin Control Center</span>
          <h1 className="text-2xl font-black mt-0.5">Store Management &amp; Analytics</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="/api/admin/reports/export?type=orders"
            className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl"
          >
            <Download className="w-4 h-4" /> Export Orders CSV
          </a>
          <a
            href="/api/admin/reports/export?type=products"
            className="flex items-center gap-1.5 bg-gray-800 hover:bg-gray-700 text-white text-xs font-bold px-4 py-2 rounded-xl border border-gray-700"
          >
            <Download className="w-4 h-4" /> Export Products CSV
          </a>
        </div>
      </div>

      {/* Responsive Sidebar + Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6 items-start">
        <aside className="min-w-0 w-full bg-white border border-[#E5E7EB] rounded-2xl p-2.5 lg:p-3 flex overflow-x-auto lg:flex-col gap-1.5 text-xs font-bold shadow-xs lg:sticky lg:top-24">
          {[
            { id: "overview", label: "Dashboard", icon: BarChart3 },
            { id: "sellers", label: `Seller Management${sellersList.filter((s) => s.status === "PENDING").length > 0 ? ` (${sellersList.filter((s) => s.status === "PENDING").length})` : ""}`, icon: Store },
            { id: "products", label: "Products", icon: ShoppingBag },
            { id: "purchases", label: "Purchases", icon: ClipboardList },
            { id: "orders", label: "Orders", icon: Package },
            { id: "couriers", label: "Couriers", icon: Truck },
            { id: "payments", label: "Order Revenues & Refunds", icon: CreditCard },
            { id: "withdrawals", label: "Withdrawals", icon: Wallet },
            { id: "returns", label: "Returns", icon: RotateCcw },
            { id: "disputes", label: "Disputes & Audit", icon: ShieldCheck },
            { id: "categories", label: "Categories & Brands", icon: Layers },
            { id: "marketing", label: "Coupons & Banners", icon: Zap },
            { id: "delivery", label: "Service Coverage", icon: MapPin },
            { id: "slots", label: "Delivery Time Slots", icon: Clock },
            { id: "customers", label: "Customers", icon: Users },
            { id: "users", label: "Users & Staff", icon: Users },
            { id: "settings", label: "Website Settings", icon: Settings },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as AdminTab)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl whitespace-nowrap shrink-0 transition-colors text-left ${
                tab === t.id ? "bg-[#15803D] text-white shadow-xs" : "text-[#171717] hover:bg-neutral-100"
              }`}
            >
              <t.icon className="w-4 h-4 shrink-0" />
              <span>{t.label}</span>
            </button>
          ))}
        </aside>

        <div className="min-w-0 space-y-6">

      {loading && !analytics ? (
        <div className="py-12 text-center text-sm text-gray-500">Loading admin data...</div>
      ) : (
        <>
          {/* OVERVIEW */}
          {tab === "overview" && analytics && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-gray-200 rounded-2xl p-5">
                  <div className="text-xs font-semibold text-gray-500">Total Revenue</div>
                  <div className="text-2xl font-black text-emerald-700 mt-1">{formatBDT(analytics.totalSales)}</div>
                  <div className="text-[11px] text-gray-500 mt-1">Today: {formatBDT(analytics.todaySales)} • Month: {formatBDT(analytics.monthlySales)}</div>
                </div>
                <div className="bg-white border border-gray-200 rounded-2xl p-5">
                  <div className="text-xs font-semibold text-gray-500">Orders Breakdown</div>
                  <div className="text-2xl font-black text-gray-900 mt-1">{analytics.totalOrders}</div>
                  <div className="text-[11px] text-gray-500 mt-1">
                    Pending: {analytics.pendingOrders} • Delivered: {analytics.deliveredOrders} • Cancelled: {analytics.cancelledOrders}
                  </div>
                </div>
                <div className="bg-white border border-gray-200 rounded-2xl p-5">
                  <div className="text-xs font-semibold text-gray-500">COD Reconciliation</div>
                  <div className="text-2xl font-black text-orange-600 mt-1">{formatBDT(analytics.codReconciliation?.collected || 0)}</div>
                  <div className="text-[11px] text-gray-500 mt-1">
                    Pending COD: {formatBDT(analytics.codReconciliation?.pending || 0)} ({analytics.codReconciliation?.totalParcels || 0} parcels)
                  </div>
                </div>
                <div className="bg-white border border-gray-200 rounded-2xl p-5">
                  <div className="text-xs font-semibold text-gray-500">Customers &amp; Catalog</div>
                  <div className="text-2xl font-black text-gray-900 mt-1">{analytics.totalCustomers}</div>
                  <div className="text-[11px] text-gray-500 mt-1">{analytics.totalProducts} active/listed products</div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* 7-Day Revenue Chart */}
                <div className="lg:col-span-7 bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
                  <h2 className="font-bold text-gray-900">7-Day Revenue Chart (BDT)</h2>
                  <div className="h-48 flex items-end gap-3 pt-4">
                    {analytics.revenueChart.map((bar) => (
                      <div key={bar.date} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <div className="text-[10px] font-bold text-gray-600">{bar.revenue > 0 ? formatBDT(bar.revenue) : ""}</div>
                        <div
                          className="w-full bg-emerald-500 rounded-t-lg transition-all"
                          style={{ height: `${Math.max(6, Math.round((bar.revenue / maxRev) * 100))}%` }}
                        />
                        <div className="text-[11px] text-gray-500">{bar.label}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Low Stock Alerts */}
                <div className="lg:col-span-5 bg-white border border-gray-200 rounded-2xl p-6 space-y-3">
                  <h2 className="font-bold text-gray-900 flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-orange-500" /> Low Stock Alerts (≤ 10)
                  </h2>
                  {analytics.lowStockProducts.length === 0 ? (
                    <p className="text-xs text-gray-500">All products are well stocked.</p>
                  ) : (
                    <div className="divide-y divide-gray-100 text-xs">
                      {analytics.lowStockProducts.map((p) => (
                        <div key={p.id} className="py-2 flex items-center justify-between">
                          <div>
                            <div className="font-bold text-gray-900">{p.name}</div>
                            <div className="text-gray-400">{p.sku}</div>
                          </div>
                          <span className="bg-red-100 text-red-700 font-bold px-2.5 py-1 rounded-full">
                            {p.stock} left
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* SELLER MANAGEMENT */}
          {tab === "sellers" && (
            <div className="space-y-4">
              {/* Sub-tabs */}
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "ALL", label: "All Sellers" },
                    { id: "PENDING", label: "Pending Approval" },
                    { id: "APPROVED", label: "Approved Sellers" },
                    { id: "REJECTED", label: "Rejected Sellers" },
                    { id: "SUSPENDED", label: "Suspended Sellers" },
                  ] as const
                ).map((sub) => {
                  const count =
                    sub.id === "ALL"
                      ? sellersList.length
                      : sellersList.filter((s) => s.status === sub.id).length;
                  const active = sellerFilter === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSellerFilter(sub.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                        active
                          ? "bg-gray-900 text-white border-gray-900"
                          : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                      }`}
                    >
                      {sub.label} ({count})
                    </button>
                  );
                })}
              </div>

              <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto text-xs">
                <table className="w-full text-left">
                  <thead className="bg-gray-50 uppercase text-gray-600">
                    <tr>
                      <th className="p-3">Store &amp; URL</th>
                      <th className="p-3">Seller Info</th>
                      <th className="p-3">Registered</th>
                      <th className="p-3">Products / Orders</th>
                      <th className="p-3">Commission</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {sellersList
                      .filter((st) => sellerFilter === "ALL" || st.status === sellerFilter)
                      .map((st) => (
                        <tr key={st.id} className="hover:bg-gray-50/60">
                          <td className="p-3">
                            <div className="font-bold text-gray-900">{st.name}</div>
                            <Link
                              href={`/store/${st.slug}`}
                              target="_blank"
                              className="text-emerald-700 hover:underline font-medium"
                            >
                              /store/{st.slug}
                            </Link>
                            <div className="text-gray-400 text-[11px]">{st.businessCategory}</div>
                          </td>
                          <td className="p-3">
                            <div className="font-semibold text-gray-900">{st.owner?.name || "—"}</div>
                            <div className="text-gray-600">{st.owner?.email || st.email}</div>
                            <div className="text-gray-500">{st.owner?.phone || st.phone}</div>
                          </td>
                          <td className="p-3 whitespace-nowrap text-gray-600">
                            {st.createdAt ? new Date(st.createdAt).toLocaleDateString() : "—"}
                          </td>
                          <td className="p-3">
                            {st._count?.products || 0} / {st._count?.orders || 0}
                          </td>
                          <td className="p-3">
                            <input
                              type="number"
                              defaultValue={st.commissionValue}
                              onBlur={async (e) => {
                                const val = Number(e.target.value);
                                if (val !== st.commissionValue) {
                                  await fetch("/api/admin/sellers", {
                                    method: "PATCH",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({
                                      storeId: st.id,
                                      commissionType: val > 0 ? "PERCENTAGE" : "NONE",
                                      commissionValue: val,
                                    }),
                                  });
                                  showToast("Commission updated");
                                  loadAll();
                                }
                              }}
                              className="w-16 px-2 py-1 border rounded-lg"
                            />
                            %
                          </td>
                          <td className="p-3">
                            <span
                              className={`inline-block px-2.5 py-1 rounded-full font-bold text-[11px] ${
                                st.status === "APPROVED"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : st.status === "PENDING"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-red-100 text-red-800"
                              }`}
                            >
                              {st.status}
                            </span>
                            {st.rejectionReason && (st.status === "REJECTED" || st.status === "SUSPENDED") && (
                              <div className="text-[11px] text-red-700 mt-1 max-w-[180px] truncate" title={st.rejectionReason}>
                                {st.rejectionReason}
                              </div>
                            )}
                          </td>
                          <td className="p-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedSeller(st)}
                                className="px-2.5 py-1 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 font-bold text-gray-700"
                              >
                                View Details
                              </button>
                              {st.status === "PENDING" && (
                                <>
                                  <button
                                    type="button"
                                    disabled={sellerActionLoading}
                                    onClick={() => handleSellerStatusAction(st.id, "APPROVED")}
                                    className="bg-[#16A34A] hover:bg-[#166534] text-white px-2.5 py-1 rounded-lg font-bold"
                                  >
                                    Approve Seller
                                  </button>
                                  <button
                                    type="button"
                                    disabled={sellerActionLoading}
                                    onClick={() => {
                                      setActionReason("");
                                      setReasonModal({ store: st, action: "REJECTED" });
                                    }}
                                    className="bg-red-600 hover:bg-red-700 text-white px-2.5 py-1 rounded-lg font-bold"
                                  >
                                    Reject Seller
                                  </button>
                                </>
                              )}
                              {st.status === "APPROVED" && (
                                <button
                                  type="button"
                                  disabled={sellerActionLoading}
                                  onClick={() => {
                                    setActionReason("");
                                    setReasonModal({ store: st, action: "SUSPENDED" });
                                  }}
                                  className="bg-amber-600 hover:bg-amber-700 text-white px-2.5 py-1 rounded-lg font-bold"
                                >
                                  Suspend Seller
                                </button>
                              )}
                              {(st.status === "REJECTED" || st.status === "SUSPENDED") && (
                                <button
                                  type="button"
                                  disabled={sellerActionLoading}
                                  onClick={() => handleSellerStatusAction(st.id, "APPROVED")}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded-lg font-bold"
                                >
                                  Reactivate Seller
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    {sellersList.filter((st) => sellerFilter === "ALL" || st.status === sellerFilter).length === 0 && (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-gray-500">
                          No sellers found in this category.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* View Details Modal */}
              {selectedSeller && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
                  <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 text-xs shadow-2xl">
                    <div className="flex items-start justify-between gap-4 border-b pb-3">
                      <div>
                        <h3 className="text-lg font-black text-gray-900">{selectedSeller.name}</h3>
                        <Link
                          href={`/store/${selectedSeller.slug}`}
                          target="_blank"
                          className="text-emerald-700 hover:underline font-semibold"
                        >
                          /store/{selectedSeller.slug}
                        </Link>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedSeller(null)}
                        className="px-3 py-1 rounded-lg border border-gray-200 hover:bg-gray-100 font-bold"
                      >
                        Close
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-gray-50 p-4 rounded-xl">
                      <div><span className="font-bold text-gray-500">Seller Name:</span> {selectedSeller.owner?.name}</div>
                      <div><span className="font-bold text-gray-500">Email:</span> {selectedSeller.owner?.email || selectedSeller.email}</div>
                      <div><span className="font-bold text-gray-500">Phone:</span> {selectedSeller.owner?.phone || selectedSeller.phone}</div>
                      <div><span className="font-bold text-gray-500">Category:</span> {selectedSeller.businessCategory}</div>
                      <div><span className="font-bold text-gray-500">Registered:</span> {selectedSeller.createdAt ? new Date(selectedSeller.createdAt).toLocaleString() : "—"}</div>
                      <div><span className="font-bold text-gray-500">Status:</span> <span className="font-bold">{selectedSeller.status}</span></div>
                      <div className="sm:col-span-2"><span className="font-bold text-gray-500">Address:</span> {selectedSeller.address}, {selectedSeller.area}, {selectedSeller.city}</div>
                      {selectedSeller.description && (
                        <div className="sm:col-span-2"><span className="font-bold text-gray-500">Description:</span> {selectedSeller.description}</div>
                      )}
                      {selectedSeller.rejectionReason && (
                        <div className="sm:col-span-2 text-red-700">
                          <span className="font-bold">Reason:</span> {selectedSeller.rejectionReason}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {selectedSeller.status !== "APPROVED" && (
                        <button
                          type="button"
                          disabled={sellerActionLoading}
                          onClick={() => handleSellerStatusAction(selectedSeller.id, "APPROVED")}
                          className="bg-[#16A34A] hover:bg-[#166534] text-white px-3.5 py-2 rounded-xl font-bold"
                        >
                          {selectedSeller.status === "PENDING" ? "Approve Seller" : "Reactivate Seller"}
                        </button>
                      )}
                      {selectedSeller.status === "PENDING" && (
                        <button
                          type="button"
                          disabled={sellerActionLoading}
                          onClick={() => {
                            setActionReason("");
                            setReasonModal({ store: selectedSeller, action: "REJECTED" });
                          }}
                          className="bg-red-600 hover:bg-red-700 text-white px-3.5 py-2 rounded-xl font-bold"
                        >
                          Reject Seller
                        </button>
                      )}
                      {selectedSeller.status === "APPROVED" && (
                        <button
                          type="button"
                          disabled={sellerActionLoading}
                          onClick={() => {
                            setActionReason("");
                            setReasonModal({ store: selectedSeller, action: "SUSPENDED" });
                          }}
                          className="bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-2 rounded-xl font-bold"
                        >
                          Suspend Seller
                        </button>
                      )}
                    </div>

                    <div className="border-t pt-3 space-y-2">
                      <h4 className="font-black text-gray-800 uppercase text-[11px]">Approval History</h4>
                      {selectedSeller.approvalHistory && selectedSeller.approvalHistory.length > 0 ? (
                        <div className="space-y-1.5">
                          {selectedSeller.approvalHistory.map((h: any) => (
                            <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 px-3 py-2 rounded-lg">
                              <div>
                                <span className="font-bold">{h.status}</span>
                                {h.reason && <span className="text-gray-600"> — {h.reason}</span>}
                              </div>
                              <div className="text-gray-400">
                                {h.adminEmail || "Admin"} • {new Date(h.createdAt).toLocaleString()}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-gray-400">No approval history recorded yet.</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Reject / Suspend Reason Modal */}
              {reasonModal && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!actionReason.trim()) {
                        showToast("Please enter a reason", "error");
                        return;
                      }
                      handleSellerStatusAction(reasonModal.store.id, reasonModal.action, actionReason.trim());
                    }}
                    className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 text-xs shadow-2xl"
                  >
                    <h3 className="text-base font-black text-gray-900">
                      {reasonModal.action === "REJECTED" ? "Reject Seller" : "Suspend Seller"}: {reasonModal.store.name}
                    </h3>
                    <p className="text-gray-600">
                      Please provide a clear reason. This will be recorded in the approval history and sent to the seller.
                    </p>
                    <textarea
                      required
                      rows={3}
                      value={actionReason}
                      onChange={(e) => setActionReason(e.target.value)}
                      placeholder="Enter reason for rejection or suspension..."
                      className="w-full border border-gray-300 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReasonModal(null);
                          setActionReason("");
                        }}
                        className="px-4 py-2 rounded-xl border border-gray-200 font-bold text-gray-700"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={sellerActionLoading}
                        className={`px-4 py-2 rounded-xl font-bold text-white ${
                          reasonModal.action === "REJECTED" ? "bg-red-600 hover:bg-red-700" : "bg-amber-600 hover:bg-amber-700"
                        }`}
                      >
                        {sellerActionLoading
                          ? "Saving..."
                          : reasonModal.action === "REJECTED"
                          ? "Confirm Reject"
                          : "Confirm Suspend"}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* WITHDRAWALS */}
          {tab === "withdrawals" && (
            <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto text-xs">
              <table className="w-full text-left">
                <thead className="bg-gray-50 uppercase text-gray-600">
                  <tr>
                    <th className="p-3">Store</th>
                    <th className="p-3">Method &amp; Account</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Settlement</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {withdrawalsList.map((w) => (
                    <tr key={w.id}>
                      <td className="p-3 font-bold">{w.store?.name}</td>
                      <td className="p-3">{w.method}: {w.accountInfo}</td>
                      <td className="p-3 font-bold text-emerald-700">{formatBDT(w.amount)}</td>
                      <td className="p-3">{w.status} {w.referenceId ? `(Ref: ${w.referenceId})` : ""}</td>
                      <td className="p-3 flex gap-2">
                        {w.status === "PENDING" && (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                const ref = window.prompt("Enter verified payout reference ID (e.g. bKash TrxID):");
                                if (!ref) return;
                                const r = await fetch("/api/admin/withdrawals", {
                                  method: "PATCH",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ id: w.id, status: "PAID", referenceId: ref }),
                                });
                                if (r.ok) {
                                  showToast("Marked as PAID");
                                  loadAll();
                                }
                              }}
                              className="bg-emerald-600 text-white px-2.5 py-1 rounded-lg font-bold"
                            >
                              Mark Paid
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await fetch("/api/admin/withdrawals", {
                                  method: "PATCH",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ id: w.id, status: "REJECTED" }),
                                });
                                loadAll();
                              }}
                              className="bg-red-100 text-red-700 px-2.5 py-1 rounded-lg font-bold"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* PURCHASES & SUPPLIERS */}
          {tab === "purchases" && (
            <div className="space-y-6 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const r = await fetch("/api/admin/purchases", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "create_supplier", name: supName, phone: supPhone }),
                    });
                    if (r.ok) {
                      showToast("Supplier added!");
                      setSupName("");
                      setSupPhone("");
                      loadAll();
                    }
                  }}
                  className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3"
                >
                  <h2 className="font-bold text-base">Add Supplier</h2>
                  <input required placeholder="Supplier Name" value={supName} onChange={(e) => setSupName(e.target.value)} className="w-full px-3 py-2 border rounded-xl" />
                  <input required placeholder="Phone" value={supPhone} onChange={(e) => setSupPhone(e.target.value)} className="w-full px-3 py-2 border rounded-xl" />
                  <button type="submit" className="bg-emerald-600 text-white font-bold px-4 py-2 rounded-xl">Save Supplier</button>
                </form>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const r = await fetch("/api/admin/purchases", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        supplierId: purSupId,
                        items: [{ productId: purProdId, quantity: Number(purQty), unitCost: Number(purCost) }],
                      }),
                    });
                    if (r.ok) {
                      showToast("Purchase recorded & stock incremented!");
                      loadAll();
                    } else showToast("Select a supplier & product", "error");
                  }}
                  className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3"
                >
                  <h2 className="font-bold text-base">Create Purchase (Auto-Updates Stock)</h2>
                  <select value={purSupId} onChange={(e) => setPurSupId(e.target.value)} className="w-full px-3 py-2 border rounded-xl bg-white">
                    <option value="">Select Supplier</option>
                    {suppliersList.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.phone})</option>)}
                  </select>
                  <select value={purProdId} onChange={(e) => setPurProdId(e.target.value)} className="w-full px-3 py-2 border rounded-xl bg-white">
                    {products.map((p) => <option key={p.id} value={p.id}>{p.name} (Stock: {p.stock})</option>)}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <input type="number" min={1} placeholder="Quantity" value={purQty} onChange={(e) => setPurQty(e.target.value)} className="px-3 py-2 border rounded-xl" />
                    <input type="number" min={1} placeholder="Unit Cost (৳)" value={purCost} onChange={(e) => setPurCost(e.target.value)} className="px-3 py-2 border rounded-xl" />
                  </div>
                  <button type="submit" className="bg-orange-500 text-white font-bold px-4 py-2 rounded-xl">Record Purchase</button>
                </form>
              </div>

              <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-gray-50 uppercase text-gray-600">
                    <tr>
                      <th className="p-3">Invoice #</th>
                      <th className="p-3">Supplier</th>
                      <th className="p-3">Total</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {purchasesList.map((pu) => (
                      <tr key={pu.id}>
                        <td className="p-3 font-bold">{pu.invoiceNumber}</td>
                        <td className="p-3">{pu.supplier?.name}</td>
                        <td className="p-3 font-bold">{formatBDT(pu.totalAmount)}</td>
                        <td className="p-3">{pu.status} ({pu.paymentStatus})</td>
                        <td className="p-3">
                          {pu.status !== "RETURNED" && (
                            <button
                              type="button"
                              onClick={async () => {
                                await fetch("/api/admin/purchases", {
                                  method: "PATCH",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ purchaseId: pu.id, action: "return" }),
                                });
                                showToast("Purchase returned");
                                loadAll();
                              }}
                              className="text-red-600 font-bold"
                            >
                              Return Purchase
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* DELIVERY TIME SLOTS */}
          {tab === "slots" && (
            <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4 text-xs">
              <h2 className="font-bold text-base">Delivery Time Slots</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const r = await fetch("/api/admin/delivery-slots", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ name: slotName, startTime: slotStart, endTime: slotEnd, maxOrders: Number(slotMax) }),
                  });
                  if (r.ok) {
                    showToast("Time slot added!");
                    setSlotName("");
                    loadAll();
                  }
                }}
                className="grid grid-cols-2 sm:grid-cols-5 gap-2"
              >
                <input required placeholder="Slot Name (e.g. Morning)" value={slotName} onChange={(e) => setSlotName(e.target.value)} className="px-3 py-2 border rounded-xl" />
                <input required placeholder="Start (09:00 AM)" value={slotStart} onChange={(e) => setSlotStart(e.target.value)} className="px-3 py-2 border rounded-xl" />
                <input required placeholder="End (12:00 PM)" value={slotEnd} onChange={(e) => setSlotEnd(e.target.value)} className="px-3 py-2 border rounded-xl" />
                <input required type="number" placeholder="Max Orders" value={slotMax} onChange={(e) => setSlotMax(e.target.value)} className="px-3 py-2 border rounded-xl" />
                <button type="submit" className="bg-emerald-600 text-white font-bold rounded-xl">Add Slot</button>
              </form>
              <div className="divide-y">
                {slotsList.map((sl) => (
                  <div key={sl.id} className="py-2 flex justify-between items-center">
                    <span><strong>{sl.name}</strong> ({sl.startTime} - {sl.endTime}) • Capacity: {sl.currentOrders}/{sl.maxOrders}</span>
                    <button type="button" onClick={async () => { await fetch(`/api/admin/delivery-slots?id=${sl.id}`, { method: "DELETE" }); loadAll(); }} className="text-red-500">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* USERS & STAFF ROLES */}
          {tab === "users" && (
            <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto text-xs">
              <table className="w-full text-left">
                <thead className="bg-gray-50 uppercase text-gray-600">
                  <tr>
                    <th className="p-3">Name</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">Role</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {usersList.map((u) => (
                    <tr key={u.id}>
                      <td className="p-3 font-bold">{u.name}</td>
                      <td className="p-3">{u.email}</td>
                      <td className="p-3">
                        <select
                          value={u.role}
                          onChange={async (e) => {
                            await fetch("/api/admin/users", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ userId: u.id, role: e.target.value }),
                            });
                            showToast("Role updated");
                            loadAll();
                          }}
                          className="px-2 py-1 border rounded-lg bg-white font-semibold"
                        >
                          {["CUSTOMER", "SELLER", "SUPER_ADMIN", "MANAGER", "ORDER_MANAGER", "PRODUCT_MANAGER", "SUPPORT_STAFF", "ADMIN"].map((r) => (
                            <option key={r} value={r}>{r}</option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch("/api/admin/users", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ userId: u.id, isSuspended: !u.isSuspended }),
                            });
                            showToast(u.isSuspended ? "User reactivated" : "User suspended");
                            loadAll();
                          }}
                          className={`px-2.5 py-1 rounded-lg font-bold ${u.isSuspended ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-800"}`}
                        >
                          {u.isSuspended ? "Suspended" : "Active"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* DISPUTES & AUDIT LOGS */}
          {tab === "disputes" && (
            <div className="space-y-6 text-xs">
              <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-2">
                <h2 className="font-bold text-base">Disputes ({disputesList.length})</h2>
                {disputesList.length === 0 ? (
                  <p className="text-gray-500">No open disputes.</p>
                ) : (
                  disputesList.map((d) => (
                    <div key={d.id} className="border-t pt-2 flex justify-between">
                      <div>
                        <strong>{d.subject}</strong> — {d.order?.orderNumber} ({d.user?.email})
                        <div className="text-gray-500">{d.details}</div>
                      </div>
                      <span className="font-bold">{d.status}</span>
                    </div>
                  ))
                )}
              </div>

              <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-2">
                <h2 className="font-bold text-base">Security Audit Logs</h2>
                <div className="divide-y max-h-72 overflow-y-auto">
                  {auditLogs.map((l) => (
                    <div key={l.id} className="py-2 flex justify-between">
                      <span><strong>{l.action}</strong> on {l.entity} ({l.user?.email || "System"})</span>
                      <span className="text-gray-400">{new Date(l.createdAt).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* PRODUCTS & BULK CSV */}
          {tab === "products" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Add Product */}
                <form onSubmit={handleCreateProduct} className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3 text-xs">
                  <h2 className="font-bold text-base text-gray-900 flex items-center gap-1.5">
                    <Plus className="w-4 h-4 text-emerald-700" /> Add New Product
                  </h2>
                  <div className="grid grid-cols-2 gap-3">
                    <input required placeholder="Product Name *" value={pName} onChange={(e) => setPName(e.target.value)} className="px-3 py-2 border rounded-xl" />
                    <input placeholder="Bengali Name" value={pNameBn} onChange={(e) => setPNameBn(e.target.value)} className="px-3 py-2 border rounded-xl" />
                    <input placeholder="SKU (auto if blank)" value={pSku} onChange={(e) => setPSku(e.target.value)} className="px-3 py-2 border rounded-xl" />
                    <input placeholder="Unit (e.g. 1 kg)" value={pUnit} onChange={(e) => setPUnit(e.target.value)} className="px-3 py-2 border rounded-xl" />
                    <input required type="number" placeholder="Regular Price *" value={pRegPrice} onChange={(e) => setPRegPrice(e.target.value)} className="px-3 py-2 border rounded-xl" />
                    <input type="number" placeholder="Discount Price" value={pDiscPrice} onChange={(e) => setPDiscPrice(e.target.value)} className="px-3 py-2 border rounded-xl" />
                    <input type="number" placeholder="Stock *" value={pStock} onChange={(e) => setPStock(e.target.value)} className="px-3 py-2 border rounded-xl" />
                    <select value={pCatId} onChange={(e) => setPCatId(e.target.value)} className="px-3 py-2 border rounded-xl bg-white">
                      {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <select value={pBrandId} onChange={(e) => setPBrandId(e.target.value)} className="w-full px-3 py-2 border rounded-xl bg-white">
                    <option value="">Select Brand (optional)</option>
                    {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                  <div className="flex items-center gap-2">
                    <input placeholder="Image URL or upload →" value={pImageUrl} onChange={(e) => setPImageUrl(e.target.value)} className="flex-1 px-3 py-2 border rounded-xl" />
                    <label className="cursor-pointer bg-gray-100 hover:bg-gray-200 px-3 py-2 rounded-xl font-semibold flex items-center gap-1">
                      <Upload className="w-3.5 h-3.5" /> Upload
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0], setPImageUrl)} />
                    </label>
                  </div>
                  <textarea rows={2} placeholder="Product description" value={pDesc} onChange={(e) => setPDesc(e.target.value)} className="w-full px-3 py-2 border rounded-xl" />
                  <button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2.5 rounded-xl">
                    Create Product
                  </button>
                </form>

                {/* Bulk CSV Upload */}
                <form onSubmit={handleBulkCsv} className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3 text-xs">
                  <h2 className="font-bold text-base text-gray-900 flex items-center gap-1.5">
                    <Upload className="w-4 h-4 text-orange-500" /> Bulk Product Upload (CSV)
                  </h2>
                  <p className="text-gray-500">
                    Headers: <code>name,nameBn,sku,categorySlug,brandSlug,regularPrice,discountPrice,stock,unit,description</code>
                  </p>
                  <textarea
                    required
                    rows={7}
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    placeholder={`name,sku,categorySlug,regularPrice,discountPrice,stock,unit\nACI Salt 1kg,DRK-SLT-99,atta-flour-sugar,42,38,100,1 kg`}
                    className="w-full px-3 py-2 border rounded-xl font-mono"
                  />
                  <button type="submit" className="bg-orange-500 hover:bg-orange-600 text-white font-bold px-5 py-2.5 rounded-xl">
                    Import CSV Products
                  </button>
                </form>
              </div>

              {/* Products Table */}
              <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
                {selectedProductIds.length > 0 && (
                  <div className="px-4 py-2.5 bg-red-50 border-b border-red-200 flex items-center justify-between text-xs">
                    <span className="font-bold text-red-800">{selectedProductIds.length} product(s) selected</span>
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteConfirm({
                          ids: selectedProductIds,
                          label: `${selectedProductIds.length} selected product(s)`,
                        })
                      }
                      className="bg-red-600 hover:bg-red-700 text-white font-bold px-3 py-1.5 rounded-lg"
                    >
                      Delete Selected
                    </button>
                  </div>
                )}
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 text-gray-600 uppercase">
                    <tr>
                      <th className="px-4 py-3 w-8">
                        <input
                          type="checkbox"
                          checked={products.length > 0 && selectedProductIds.length === products.length}
                          onChange={(e) =>
                            setSelectedProductIds(e.target.checked ? products.map((p) => p.id) : [])
                          }
                        />
                      </th>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3">SKU</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Price</th>
                      <th className="px-4 py-3">Stock</th>
                      <th className="px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {products.map((p) => (
                      <tr key={p.id} className={!p.isActive ? "bg-gray-50/70 opacity-75" : ""}>
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={selectedProductIds.includes(p.id)}
                            onChange={(e) =>
                              setSelectedProductIds((prev) =>
                                e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id)
                              )
                            }
                          />
                        </td>
                        <td className="px-4 py-3 font-bold text-gray-900">
                          <div>{p.name}</div>
                          <div className="text-[11px] font-normal text-gray-500 flex items-center gap-1.5 mt-0.5">
                            <span>{p.store?.name || "Platform"}</span>
                            {!p.isActive && (
                              <span className="px-1.5 py-0.5 rounded bg-gray-200 text-gray-700 font-bold text-[10px]">
                                Archived
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-500">{p.sku}</td>
                        <td className="px-4 py-3">{p.category?.name}</td>
                        <td className="px-4 py-3 font-semibold">
                          <div>{formatBDT(p.discountPrice ?? p.regularPrice)}</div>
                          {p.discountPercent >= 75 && (
                            <span className="inline-block mt-0.5 bg-red-100 text-red-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                              ⚠ Suspicious -{p.discountPercent}% (Reg: {formatBDT(p.regularPrice)})
                            </span>
                          )}
                          {p.discountPercent >= 50 && p.discountPercent < 75 && (
                            <span className="inline-block mt-0.5 bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                              High Discount -{p.discountPercent}%
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              defaultValue={p.stock}
                              onBlur={(e) => {
                                const v = Number(e.target.value);
                                if (v !== p.stock) handleQuickStock(p.id, v);
                              }}
                              className="w-16 px-2 py-1 border rounded-lg"
                            />
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setDeleteConfirm({ ids: [p.id], label: p.name })}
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

              {deleteConfirm && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
                  <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 text-xs shadow-2xl">
                    <h3 className="text-base font-black text-gray-900">Confirm Product Deletion</h3>
                    <p className="text-gray-600 leading-relaxed">
                      Are you sure you want to delete <strong>{deleteConfirm.label}</strong>? Products with no order or purchase history will be permanently deleted. Products linked to existing orders will be safely archived instead to preserve order history.
                    </p>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        disabled={deleteBusy}
                        onClick={() => setDeleteConfirm(null)}
                        className="px-4 py-2 rounded-xl border border-gray-200 font-bold text-gray-700"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={deleteBusy}
                        onClick={async () => {
                          setDeleteBusy(true);
                          try {
                            const res = await fetch("/api/admin/products", {
                              method: "DELETE",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ ids: deleteConfirm.ids }),
                            });
                            const d = await res.json().catch(() => ({}));
                            if (!res.ok) {
                              showToast(d.error || "Failed to delete product.", "error");
                            } else {
                              showToast(d.message || "Product deleted.");
                              setSelectedProductIds((prev) => prev.filter((id) => !deleteConfirm.ids.includes(id)));
                              setDeleteConfirm(null);
                              loadAll();
                            }
                          } finally {
                            setDeleteBusy(false);
                          }
                        }}
                        className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold"
                      >
                        {deleteBusy ? "Deleting..." : "Confirm Delete"}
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
                    { id: "AWAITING", label: "Pending Confirmation" },
                    { id: "CUSTOMER_CONFIRMED", label: "Customer Confirmed" },
                    { id: "SELLER_CONFIRMED", label: "Seller Phone Confirmed" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAdminOrderConfirmFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                      adminOrderConfirmFilter === f.id
                        ? "bg-gray-900 text-white border-gray-900"
                        : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 text-gray-600 uppercase">
                    <tr>
                      <th className="px-4 py-3">Order #</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Area</th>
                      <th className="px-4 py-3">Total</th>
                      <th className="px-4 py-3">Payment</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Delivery Confirmation</th>
                      <th className="px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {orders
                      .filter((o) => {
                        if (adminOrderConfirmFilter === "DELIVERED") return o.status === "DELIVERED";
                        if (adminOrderConfirmFilter === "AWAITING") {
                          return o.status === "DELIVERED" && (!o.deliveryConfirmationStatus || o.deliveryConfirmationStatus === "PENDING");
                        }
                        if (adminOrderConfirmFilter === "CUSTOMER_CONFIRMED") return o.deliveryConfirmationStatus === "CUSTOMER_CONFIRMED";
                        if (adminOrderConfirmFilter === "SELLER_CONFIRMED") return o.deliveryConfirmationStatus === "SELLER_CONFIRMED";
                        return true;
                      })
                      .map((o) => (
                        <tr key={o.id}>
                          <td className="px-4 py-3 font-bold">
                            <div>{o.orderNumber}</div>
                            {o.store?.name && <div className="text-[10px] font-normal text-gray-500">{o.store.name}</div>}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold">{o.customerName}</div>
                            <div className="text-gray-400">{o.customerPhone}</div>
                          </td>
                          <td className="px-4 py-3">{o.area}, {o.district}</td>
                          <td className="px-4 py-3 font-bold text-emerald-700">{formatBDT(o.totalAmount)}</td>
                          <td className="px-4 py-3">{o.paymentMethod} ({o.paymentStatus})</td>
                          <td className="px-4 py-3">
                            <select
                              value={o.status}
                              onChange={(e) => handleUpdateOrderStatus(o.id, e.target.value)}
                              className="px-2.5 py-1.5 border border-gray-200 rounded-lg bg-white font-semibold"
                            >
                              {ORDER_STATUSES.map((s) => (
                                <option key={s} value={s}>{s}</option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3 space-y-0.5">
                            {o.status !== "DELIVERED" ? (
                              <span className="text-gray-400">—</span>
                            ) : !o.deliveryConfirmationStatus || o.deliveryConfirmationStatus === "PENDING" ? (
                              <span className="inline-block px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                                Pending Confirmation
                              </span>
                            ) : (
                              <div>
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-full font-bold text-[10px] ${
                                    o.deliveryConfirmationStatus === "CUSTOMER_CONFIRMED"
                                      ? "bg-emerald-100 text-[#15803D]"
                                      : "bg-blue-100 text-blue-800"
                                  }`}
                                >
                                  {o.deliveryConfirmationStatus === "CUSTOMER_CONFIRMED"
                                    ? "Customer Confirmed"
                                    : "Seller Phone Confirmed"}
                                </span>
                                <div className="text-[10px] text-gray-500">
                                  {o.deliveryConfirmationMethod} • {o.deliveryConfirmedAt ? new Date(o.deliveryConfirmedAt).toLocaleString() : ""}
                                </div>
                                {o.deliveryConfirmedBy && (
                                  <div className="text-[10px] text-gray-400">By: {o.deliveryConfirmedBy}</div>
                                )}
                                {o.sellerCallNote && (
                                  <div className="text-[10px] text-gray-600 italic">Note: {o.sellerCallNote}</div>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 flex items-center gap-2">
                        <Link
                          href={`/orders/${encodeURIComponent(o.orderNumber)}/invoice`}
                          className="text-emerald-700 hover:underline flex items-center gap-1 font-semibold"
                        >
                          <FileText className="w-3.5 h-3.5" /> Invoice
                        </Link>
                        <select
                          defaultValue=""
                          onChange={async (e) => {
                            const provider = e.target.value;
                            if (!provider) return;
                            const res = await fetch("/api/admin/couriers", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ orderId: o.id, provider }),
                            });
                            const d = await res.json();
                            if (!res.ok) showToast(d.error || "Dispatch failed", "error");
                            else {
                              showToast(`Dispatched via ${provider}!`);
                              loadAll();
                            }
                            e.target.value = "";
                          }}
                          className="px-2 py-1 border border-gray-200 rounded-lg bg-gray-50 text-[11px]"
                        >
                          <option value="">Dispatch Courier...</option>
                          <option value="PATHAO">Pathao</option>
                          <option value="STEADFAST">Steadfast</option>
                          <option value="REDX">RedX</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          )}

          {/* COURIERS */}
          {tab === "couriers" && (
            <div className="space-y-6 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {courierProviders.map((cp) => (
                  <div key={cp.provider} className="bg-white border border-gray-200 rounded-2xl p-4 space-y-1">
                    <div className="flex justify-between items-center">
                      <strong className="text-sm">{cp.label}</strong>
                      <span className={`px-2 py-0.5 rounded-full font-bold ${cp.configured ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                        {cp.configured ? "Configured" : "Credentials Needed"}
                      </span>
                    </div>
                    <div className="text-gray-500">Env: {cp.requiredEnv.join(", ")}</div>
                  </div>
                ))}
              </div>
              <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-gray-50 text-gray-600 uppercase">
                    <tr>
                      <th className="p-3">Tracking #</th>
                      <th className="p-3">Order</th>
                      <th className="p-3">Courier</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">COD</th>
                      <th className="p-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {shipments.map((sh) => (
                      <tr key={sh.id}>
                        <td className="p-3 font-mono font-bold">{sh.trackingNumber}</td>
                        <td className="p-3">{sh.order?.orderNumber} ({sh.order?.customerName})</td>
                        <td className="p-3 font-bold">{sh.provider}</td>
                        <td className="p-3">{sh.status}</td>
                        <td className="p-3">{formatBDT(sh.codAmount)} ({sh.codCollected ? "Collected" : "Pending"})</td>
                        <td className="p-3 flex gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await fetch("/api/admin/couriers", {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ shipmentId: sh.id, action: "sync" }),
                              });
                              const d = await res.json();
                              if (!res.ok) showToast(d.error, "error");
                              else {
                                showToast("Tracking synced");
                                loadAll();
                              }
                            }}
                            className="text-emerald-700 font-bold flex items-center gap-1"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> Sync
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch("/api/admin/couriers", {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ shipmentId: sh.id, codCollected: !sh.codCollected }),
                              });
                              loadAll();
                            }}
                            className="text-orange-600 font-bold"
                          >
                            Toggle COD
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PAYMENTS & REFUNDS */}
          {tab === "payments" && (
            <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto text-xs">
              <table className="w-full text-left">
                <thead className="bg-gray-50 text-gray-600 uppercase">
                  <tr>
                    <th className="p-3">Tran ID</th>
                    <th className="p-3">Order</th>
                    <th className="p-3">Gateway</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">IPN</th>
                    <th className="p-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="p-3 font-mono font-bold">{tx.tranId}</td>
                      <td className="p-3">{tx.order?.customerName}</td>
                      <td className="p-3">{tx.gateway}</td>
                      <td className="p-3 font-bold">{formatBDT(tx.amount)}</td>
                      <td className="p-3">{tx.status}</td>
                      <td className="p-3">{tx.ipnVerified ? "Verified" : "—"}</td>
                      <td className="p-3">
                        {tx.status === "PAID" && (
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await fetch("/api/admin/payments/refund", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ transactionId: tx.id, refundAmount: tx.amount, reason: "Admin refund" }),
                              });
                              const d = await res.json();
                              if (!res.ok) showToast(d.error, "error");
                              else {
                                showToast("Refunded!");
                                loadAll();
                              }
                            }}
                            className="text-red-600 font-bold hover:underline"
                          >
                            Issue Refund
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* RETURNS */}
          {tab === "returns" && (
            <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto text-xs">
              <table className="w-full text-left">
                <thead className="bg-gray-50 text-gray-600 uppercase">
                  <tr>
                    <th className="p-3">Order</th>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Reason</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {returnsList.map((rt) => (
                    <tr key={rt.id}>
                      <td className="p-3 font-bold">{rt.order?.orderNumber}</td>
                      <td className="p-3">{rt.user?.name} ({rt.user?.email})</td>
                      <td className="p-3">{rt.reason}</td>
                      <td className="p-3">
                        <select
                          value={rt.status}
                          onChange={async (e) => {
                            await fetch("/api/returns", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ id: rt.id, status: e.target.value }),
                            });
                            showToast("Return updated");
                            loadAll();
                          }}
                          className="px-2 py-1 border rounded-lg bg-white font-semibold"
                        >
                          {["REQUESTED", "APPROVED", "REJECTED", "PICKED_UP", "REFUNDED"].map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* CATEGORIES & BRANDS */}
          {tab === "categories" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4 text-xs">
                <h2 className="font-bold text-base">Categories ({categories.length})</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await fetch("/api/admin/categories", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ name: catName, nameBn: catNameBn }),
                    });
                    setCatName("");
                    setCatNameBn("");
                    loadAll();
                  }}
                  className="flex gap-2"
                >
                  <input required placeholder="Category Name" value={catName} onChange={(e) => setCatName(e.target.value)} className="flex-1 px-3 py-2 border rounded-xl" />
                  <input placeholder="Bengali" value={catNameBn} onChange={(e) => setCatNameBn(e.target.value)} className="flex-1 px-3 py-2 border rounded-xl" />
                  <button type="submit" className="bg-emerald-600 text-white font-bold px-4 rounded-xl">Add</button>
                </form>
                <div className="max-h-80 overflow-y-auto divide-y">
                  {categories.map((c) => (
                    <div key={c.id} className="py-2 flex justify-between">
                      <span>{c.icon} <strong>{c.name}</strong> ({c.nameBn})</span>
                      <span className="text-gray-400">{c._count?.products || 0} items</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4 text-xs">
                <h2 className="font-bold text-base">Brands ({brands.length})</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await fetch("/api/admin/brands", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ name: brandName }),
                    });
                    setBrandName("");
                    loadAll();
                  }}
                  className="flex gap-2"
                >
                  <input required placeholder="Brand Name" value={brandName} onChange={(e) => setBrandName(e.target.value)} className="flex-1 px-3 py-2 border rounded-xl" />
                  <button type="submit" className="bg-emerald-600 text-white font-bold px-4 rounded-xl">Add</button>
                </form>
                <div className="max-h-80 overflow-y-auto divide-y">
                  {brands.map((b) => (
                    <div key={b.id} className="py-2 flex justify-between">
                      <strong>{b.name}</strong>
                      <span className="text-gray-400">{b._count?.products || 0} items</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* MARKETING: BANNERS, FLASH SALES, COUPONS */}
          {tab === "marketing" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
              {/* Coupons */}
              <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4">
                <h2 className="font-bold text-base flex items-center gap-1.5"><Tag className="w-4 h-4 text-emerald-700" /> Coupons</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await fetch("/api/admin/coupons", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ code: couponCode, discountType: "PERCENTAGE", discountValue: Number(couponVal), minOrderAmount: Number(couponMin) }),
                    });
                    setCouponCode("");
                    loadAll();
                  }}
                  className="grid grid-cols-4 gap-2"
                >
                  <input required placeholder="CODE" value={couponCode} onChange={(e) => setCouponCode(e.target.value)} className="px-2.5 py-2 border rounded-xl uppercase" />
                  <input required type="number" placeholder="% Off" value={couponVal} onChange={(e) => setCouponVal(e.target.value)} className="px-2.5 py-2 border rounded-xl" />
                  <input required type="number" placeholder="Min ৳" value={couponMin} onChange={(e) => setCouponMin(e.target.value)} className="px-2.5 py-2 border rounded-xl" />
                  <button type="submit" className="bg-emerald-600 text-white font-bold rounded-xl">Add</button>
                </form>
                <div className="divide-y">
                  {coupons.map((c) => (
                    <div key={c.id} className="py-2 flex justify-between items-center">
                      <div><strong>{c.code}</strong> — {c.discountValue}{c.discountType === "PERCENTAGE" ? "%" : "৳"} off (Min ৳{c.minOrderAmount})</div>
                      <button type="button" onClick={async () => { await fetch(`/api/admin/coupons?id=${c.id}`, { method: "DELETE" }); loadAll(); }} className="text-red-500">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Banners & Flash Sales */}
              <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4">
                <h2 className="font-bold text-base flex items-center gap-1.5"><ImageIcon className="w-4 h-4 text-orange-500" /> Homepage Banners</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await fetch("/api/admin/banners", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ title: bannerTitle, subtitle: bannerSub, imageUrl: bannerImg, placement: "HERO" }),
                    });
                    setBannerTitle("");
                    setBannerSub("");
                    loadAll();
                  }}
                  className="space-y-2"
                >
                  <input required placeholder="Banner Title" value={bannerTitle} onChange={(e) => setBannerTitle(e.target.value)} className="w-full px-3 py-2 border rounded-xl" />
                  <input placeholder="Subtitle" value={bannerSub} onChange={(e) => setBannerSub(e.target.value)} className="w-full px-3 py-2 border rounded-xl" />
                  <button type="submit" className="bg-orange-500 text-white font-bold px-4 py-2 rounded-xl">Add Hero Banner</button>
                </form>
                <div className="divide-y">
                  {banners.map((b) => (
                    <div key={b.id} className="py-2 flex justify-between items-center">
                      <div><strong>{b.title}</strong> ({b.placement})</div>
                      <button type="button" onClick={async () => { await fetch(`/api/admin/banners?id=${b.id}`, { method: "DELETE" }); loadAll(); }} className="text-red-500">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="border-t pt-3">
                  <div className="font-bold mb-1">Active Flash Sales ({flashSales.length})</div>
                  {flashSales.map((f) => (
                    <div key={f.id} className="text-gray-600">{f.title} — Ends {new Date(f.endsAt).toLocaleString()}</div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* DELIVERY AREAS */}
          {tab === "delivery" && (
            <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4 text-xs">
              <h2 className="font-bold text-base">Bangladesh Delivery Areas &amp; Charges</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await fetch("/api/admin/delivery-areas", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      district: areaDist,
                      city: areaDist,
                      area: areaName,
                      deliveryCharge: Number(areaFee),
                      freeDeliveryMin: Number(areaFreeMin),
                      minOrderAmount: 200,
                    }),
                  });
                  setAreaName("");
                  loadAll();
                }}
                className="grid grid-cols-2 sm:grid-cols-5 gap-2"
              >
                <input required placeholder="District" value={areaDist} onChange={(e) => setAreaDist(e.target.value)} className="px-3 py-2 border rounded-xl" />
                <input required placeholder="Area Name" value={areaName} onChange={(e) => setAreaName(e.target.value)} className="px-3 py-2 border rounded-xl" />
                <input required type="number" placeholder="Fee (৳)" value={areaFee} onChange={(e) => setAreaFee(e.target.value)} className="px-3 py-2 border rounded-xl" />
                <input required type="number" placeholder="Free Min (৳)" value={areaFreeMin} onChange={(e) => setAreaFreeMin(e.target.value)} className="px-3 py-2 border rounded-xl" />
                <button type="submit" className="bg-emerald-600 text-white font-bold rounded-xl">Save Area</button>
              </form>
              <div className="divide-y">
                {areas.map((a) => (
                  <div key={a.id} className="py-2 flex justify-between items-center">
                    <span><strong>{a.area}</strong>, {a.district} — Fee: ৳{a.deliveryCharge} | Free ≥ ৳{a.freeDeliveryMin}</span>
                    <button type="button" onClick={async () => { await fetch(`/api/admin/delivery-areas?id=${a.id}`, { method: "DELETE" }); loadAll(); }} className="text-red-500">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CUSTOMERS */}
          {tab === "customers" && (
            <div className="bg-white border border-gray-200 rounded-2xl overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 text-gray-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Orders</th>
                    <th className="px-4 py-3">Verified</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {customers.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-bold">{c.name}</td>
                      <td className="px-4 py-3">{c.email}</td>
                      <td className="px-4 py-3">{c.phone || "—"}</td>
                      <td className="px-4 py-3 font-bold">{c._count?.orders || 0}</td>
                      <td className="px-4 py-3">{c.isVerified ? "Yes" : "No"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* SETTINGS */}
          {tab === "settings" && (
            <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-5 text-xs max-w-2xl">
              <h2 className="font-bold text-base">Website, SEO &amp; Payment Settings</h2>
              <div className="space-y-2">
                <label className="font-bold text-gray-700">SEO Title</label>
                <input
                  defaultValue={settings.seo?.title || ""}
                  onBlur={(e) => handleSaveSetting("seo", { ...(settings.seo || {}), title: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>
              <div className="space-y-2">
                <label className="font-bold text-gray-700">Top Announcement Text</label>
                <input
                  defaultValue={settings.announcement?.text || ""}
                  onBlur={(e) => handleSaveSetting("announcement", { ...(settings.announcement || {}), text: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl"
                />
              </div>
              <div className="bg-gray-50 p-4 rounded-xl space-y-1">
                <div className="font-bold text-gray-900">Configured Payment Gateways</div>
                <p className="text-gray-600">
                  Cash on Delivery is active. Online gateways (bKash, Nagad, Rocket, SSLCommerz Cards) activate automatically when their merchant credentials are set in <code>.env</code>.
                </p>
              </div>
            </div>
          )}
        </>
      )}
        </div>
      </div>
    </div>
  );
}
