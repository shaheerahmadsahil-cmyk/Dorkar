"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Bell, FileText, Heart, MapPin, Package, RotateCcw, Star, Trash2, User } from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { ProductCard, ProductCardData } from "@/components/ProductCard";
import { formatBDT } from "@/lib/format";

interface OrderItemSummary {
  id: string;
  orderNumber: string;
  totalAmount: number;
  status: string;
  paymentMethod: string;
  createdAt: string;
  deliveredAt?: string | null;
  deliveryConfirmationStatus?: "PENDING" | "CUSTOMER_CONFIRMED" | "SELLER_CONFIRMED";
  deliveryConfirmedAt?: string | null;
  deliveryConfirmationMethod?: "CUSTOMER_WEBSITE" | "SELLER_PHONE" | null;
  sellerCallNote?: string | null;
  items: { id: string; productName: string; quantity: number }[];
}

interface AddressRecord {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  district: string;
  city: string;
  area: string;
  streetAddress: string;
  isDefault: boolean;
}

interface ReviewRecord {
  id: string;
  rating: number;
  title: string | null;
  comment: string;
  createdAt: string;
  product: { name: string; slug: string };
}

function AccountInner() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") || "orders";
  const { user, userLoading, refreshUser, deliveryAreas, showToast } = useStore();

  const [tab, setTab] = useState(initialTab);
  const [dataLoading, setDataLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirmOrderTarget, setConfirmOrderTarget] = useState<OrderItemSummary | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [orders, setOrders] = useState<OrderItemSummary[]>([]);
  const [addresses, setAddresses] = useState<AddressRecord[]>([]);
  const [wishlist, setWishlist] = useState<ProductCardData[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [notifications, setNotifications] = useState<{ id: string; title: string; message: string; link: string | null; isRead: boolean; createdAt: string }[]>([]);
  const [returns, setReturns] = useState<{ id: string; reason: string; status: string; refundAmount: number | null; order: { orderNumber: string } }[]>([]);
  const [retOrderNumber, setRetOrderNumber] = useState("");
  const [retReason, setRetReason] = useState("");
  const [retDetails, setRetDetails] = useState("");

  // Profile form
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  // New Address form
  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrStreet, setAddrStreet] = useState("");
  const [addrAreaId, setAddrAreaId] = useState("");

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setPhone(user.phone || "");
    setDataLoading(true);
    setLoadError(null);

    Promise.all([
      fetch("/api/orders").then((r) => (r.ok ? r.json() : Promise.reject())),
      fetch("/api/account/addresses").then((r) => (r.ok ? r.json() : Promise.reject())),
      fetch("/api/wishlist").then((r) => (r.ok ? r.json() : Promise.reject())),
      fetch("/api/account/profile").then((r) => (r.ok ? r.json() : Promise.reject())),
      fetch("/api/notifications").then((r) => (r.ok ? r.json() : Promise.reject())),
      fetch("/api/returns").then((r) => (r.ok ? r.json() : Promise.reject())),
    ])
      .then(([ordData, addrData, wishData, profData, notifData, retData]) => {
        setOrders(ordData.orders || []);
        setAddresses(addrData.addresses || []);
        setWishlist((wishData.items || []).map((w: { product: ProductCardData }) => w.product));
        setReviews(profData.reviews || []);
        setNotifications(notifData.notifications || []);
        setReturns(retData.returns || []);
      })
      .catch(() => {
        setLoadError("Some account data could not be loaded. Please refresh to try again.");
      })
      .finally(() => {
        setDataLoading(false);
      });
  }, [user]);

  if (userLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-10 space-y-4">
        <div className="h-24 rounded-2xl bg-gray-200 animate-pulse" />
        <div className="h-10 rounded-xl bg-gray-100 animate-pulse w-2/3" />
        <div className="h-56 rounded-2xl bg-gray-100 animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-black text-gray-900">Sign In Required</h1>
        <p className="text-sm text-gray-500">Please sign in to view your orders, saved addresses, and wishlist.</p>
        <Link href="/auth/login" className="inline-block bg-emerald-600 text-white font-bold px-6 py-3 rounded-xl text-sm">
          Sign In / Register
        </Link>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/account/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        phone,
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Update failed", "error");
    } else {
      await refreshUser();
      setCurrentPassword("");
      setNewPassword("");
      showToast("Profile updated!");
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const area = deliveryAreas.find((a) => a.id === addrAreaId) || deliveryAreas[0];
    const res = await fetch("/api/account/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: addrLabel,
        recipientName: user.name,
        phone: user.phone || "01700000000",
        district: area.district,
        city: area.city,
        area: area.area,
        streetAddress: addrStreet,
        isDefault: addresses.length === 0,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setAddresses((prev) => [data.address, ...prev]);
      setAddrStreet("");
      showToast("Address saved!");
    }
  };

  const handleDeleteAddress = async (id: string) => {
    await fetch(`/api/account/addresses?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    setAddresses((prev) => prev.filter((a) => a.id !== id));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="bg-[#166534] text-white rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">DORKAR Customer Account</span>
          <h1 className="text-xl sm:text-2xl font-black mt-0.5">{user.name}</h1>
          <p className="text-xs text-emerald-100">{user.email} • {user.isVerified ? "Verified Account" : "Unverified"}</p>
        </div>
        {user.role === "ADMIN" && (
          <Link href="/admin" className="bg-[#F97316] hover:bg-orange-600 text-white font-bold px-4 py-2 rounded-xl text-xs transition-colors">
            Open Admin Dashboard →
          </Link>
        )}
      </div>

      {/* Responsive Tabs */}
      <div className="flex overflow-x-auto sm:flex-wrap gap-2 border-b border-[#E5E7EB] pb-3 text-xs font-bold">
        {[
          { id: "orders", label: "Order History", icon: Package },
          { id: "returns", label: "Returns & Refunds", icon: RotateCcw },
          { id: "notifications", label: "Notifications", icon: Bell },
          { id: "wishlist", label: "Wishlist", icon: Heart },
          { id: "addresses", label: "Saved Addresses", icon: MapPin },
          { id: "reviews", label: "My Reviews", icon: Star },
          { id: "profile", label: "Profile & Password", icon: User },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl whitespace-nowrap shrink-0 transition-colors ${
              tab === t.id ? "bg-[#15803D] text-white shadow-xs" : "bg-white border border-[#E5E7EB] text-[#171717] hover:bg-neutral-50"
            }`}
          >
            <t.icon className="w-4 h-4" />
            {t.label}
          </button>
        ))}
      </div>

      {loadError && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-3 text-xs font-semibold">
          {loadError}
        </div>
      )}

      {dataLoading && (
        <div className="grid grid-cols-1 gap-3">
          <div className="h-20 rounded-2xl bg-gray-100 animate-pulse" />
          <div className="h-20 rounded-2xl bg-gray-100 animate-pulse" />
        </div>
      )}

      {!dataLoading && tab === "orders" && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-500">
              You have not placed any orders yet.
            </div>
          ) : (
            orders.map((o) => (
              <div key={o.id} className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="font-bold text-gray-900">{o.orderNumber}</div>
                  <div className="text-xs text-gray-500">
                    {new Date(o.createdAt).toLocaleDateString()} • {o.items.length} items • {o.paymentMethod}
                  </div>
                  {o.status === "DELIVERED" && (
                    <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-semibold text-gray-600">
                        Product Delivered{o.deliveredAt ? ` on ${new Date(o.deliveredAt).toLocaleString()}` : ""}
                      </span>
                      {(!o.deliveryConfirmationStatus || o.deliveryConfirmationStatus === "PENDING") && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">
                          Awaiting Your Confirmation
                        </span>
                      )}
                      {o.deliveryConfirmationStatus === "CUSTOMER_CONFIRMED" && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-[#15803D] font-bold">
                          Delivery Confirmed (You • {o.deliveryConfirmedAt ? new Date(o.deliveryConfirmedAt).toLocaleString() : ""})
                        </span>
                      )}
                      {o.deliveryConfirmationStatus === "SELLER_CONFIRMED" && (
                        <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold">
                          Confirmed by Seller (Phone Verification{o.deliveryConfirmedAt ? ` • ${new Date(o.deliveryConfirmedAt).toLocaleString()}` : ""})
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1 rounded-full">
                    {o.status.replace(/_/g, " ")}
                  </span>
                  <span className="font-extrabold text-gray-900">{formatBDT(o.totalAmount)}</span>
                  {o.status === "DELIVERED" && (!o.deliveryConfirmationStatus || o.deliveryConfirmationStatus === "PENDING") && (
                    <button
                      type="button"
                      onClick={() => setConfirmOrderTarget(o)}
                      className="bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold px-3.5 py-1.5 rounded-xl shadow-xs transition-colors"
                    >
                      Confirm Received
                    </button>
                  )}
                  <Link
                    href={`/orders/${encodeURIComponent(o.orderNumber)}/invoice`}
                    className="text-xs font-bold text-emerald-700 hover:underline flex items-center gap-1"
                  >
                    <FileText className="w-3.5 h-3.5" /> Invoice
                  </Link>
                  <Link
                    href={`/track-order?orderNumber=${encodeURIComponent(o.orderNumber)}`}
                    className="text-xs font-bold text-orange-600 hover:underline"
                  >
                    Track →
                  </Link>
                  {(o.status === "PENDING" || o.status === "CONFIRMED") && (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await fetch("/api/orders", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ orderId: o.id, action: "CANCEL" }),
                        });
                        const data = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          showToast(data.error || "Could not cancel order", "error");
                        } else {
                          showToast("Order cancelled");
                          setOrders((prev) => prev.map((x) => (x.id === o.id ? { ...x, status: "CANCELLED" } : x)));
                        }
                      }}
                      className="text-xs font-bold text-red-600 hover:underline"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}



      {tab === "returns" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            <h3 className="font-bold text-gray-900">Your Return &amp; Refund Requests</h3>
            {returns.length === 0 ? (
              <div className="bg-white border border-gray-200 rounded-2xl p-6 text-sm text-gray-500">
                No return requests submitted.
              </div>
            ) : (
              returns.map((r) => (
                <div key={r.id} className="bg-white border border-gray-200 rounded-2xl p-4 flex justify-between items-center text-sm">
                  <div>
                    <div className="font-bold text-gray-900">{r.order.orderNumber}</div>
                    <div className="text-xs text-gray-500">{r.reason}</div>
                  </div>
                  <span className="bg-amber-100 text-amber-800 text-xs font-bold px-3 py-1 rounded-full">{r.status}</span>
                </div>
              ))
            )}
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await fetch("/api/returns", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ orderNumber: retOrderNumber, reason: retReason, details: retDetails }),
              });
              const data = await res.json();
              if (!res.ok) showToast(data.error || "Could not submit return", "error");
              else {
                showToast("Return request submitted!");
                setRetOrderNumber("");
                setRetReason("");
                setRetDetails("");
                fetch("/api/returns").then((r) => r.json()).then((d) => setReturns(d.returns || []));
              }
            }}
            className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3 text-sm h-fit"
          >
            <h3 className="font-bold text-gray-900">Request Return / Refund</h3>
            <input
              required
              placeholder="Delivered Order Number (e.g. DRK-20261128-1001)"
              value={retOrderNumber}
              onChange={(e) => setRetOrderNumber(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl"
            />
            <input
              required
              placeholder="Reason (e.g. Damaged item, Wrong item)"
              value={retReason}
              onChange={(e) => setRetReason(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl"
            />
            <textarea
              rows={2}
              placeholder="Additional details"
              value={retDetails}
              onChange={(e) => setRetDetails(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl"
            />
            <button type="submit" className="bg-orange-500 hover:bg-orange-600 text-white font-bold px-5 py-2.5 rounded-xl text-xs">
              Submit Request
            </button>
          </form>
        </div>
      )}

      {tab === "notifications" && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-gray-900">Notifications</h3>
            {notifications.some((n) => !n.isRead) && (
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) });
                  setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
                }}
                className="text-xs font-bold text-emerald-700 hover:underline"
              >
                Mark all as read
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-500">
              No notifications yet.
            </div>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className={`border rounded-2xl p-4 flex justify-between items-center text-sm ${n.isRead ? "bg-white border-gray-200" : "bg-emerald-50 border-emerald-200"}`}>
                <div>
                  <div className="font-bold text-gray-900">{n.title}</div>
                  <div className="text-xs text-gray-600">{n.message}</div>
                </div>
                {n.link && (
                  <Link href={n.link} className="text-xs font-bold text-emerald-700 hover:underline">
                    View →
                  </Link>
                )}
              </div>
            ))
          )}
        </div>
      )}



      {tab === "wishlist" && (
        <div>
          {wishlist.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-500">
              Your wishlist is empty.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {wishlist.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      )}



      {tab === "addresses" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            {addresses.map((a) => (
              <div key={a.id} className="bg-white border border-gray-200 rounded-2xl p-4 flex justify-between items-start">
                <div className="text-sm space-y-0.5">
                  <div className="font-bold text-gray-900">{a.label} {a.isDefault && <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full ml-1">Default</span>}</div>
                  <div className="text-gray-600">{a.streetAddress}</div>
                  <div className="text-xs text-gray-500">{a.area}, {a.district}</div>
                </div>
                <button type="button" onClick={() => handleDeleteAddress(a.id)} className="text-gray-400 hover:text-red-500">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddAddress} className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3 text-sm h-fit">
            <h3 className="font-bold text-gray-900">Add New Address</h3>
            <input
              type="text"
              required
              value={addrLabel}
              onChange={(e) => setAddrLabel(e.target.value)}
              placeholder="Label (Home, Office)"
              className="w-full px-3 py-2 border border-gray-200 rounded-xl"
            />
            <select
              value={addrAreaId}
              onChange={(e) => setAddrAreaId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl bg-white"
            >
              {deliveryAreas.map((a) => (
                <option key={a.id} value={a.id}>{a.area}, {a.district}</option>
              ))}
            </select>
            <textarea
              required
              rows={2}
              value={addrStreet}
              onChange={(e) => setAddrStreet(e.target.value)}
              placeholder="House, Road, Flat details"
              className="w-full px-3 py-2 border border-gray-200 rounded-xl"
            />
            <button type="submit" className="bg-emerald-600 text-white font-bold px-5 py-2.5 rounded-xl text-xs">
              Save Address
            </button>
          </form>
        </div>
      )}

      {tab === "reviews" && (
        <div className="space-y-3">
          {reviews.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-500">
              You haven&apos;t reviewed any products yet.
            </div>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="bg-white border border-gray-200 rounded-2xl p-4 space-y-1">
                <Link href={`/products/${r.product.slug}`} className="font-bold text-sm text-emerald-700 hover:underline">
                  {r.product.name}
                </Link>
                <div className="text-xs text-amber-500 font-bold">{"★".repeat(r.rating)}</div>
                <p className="text-sm text-gray-700">{r.comment}</p>
              </div>
            ))
          )}
        </div>
      )}



      {confirmOrderTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 text-xs shadow-2xl">
            <h3 className="text-base font-black text-gray-900">Have you received your product?</h3>
            <p className="text-gray-600 leading-relaxed">
              Please confirm that you have physically received order <strong>{confirmOrderTarget.orderNumber}</strong>. This cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmOrderTarget(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 font-bold text-gray-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={async () => {
                  setConfirmBusy(true);
                  try {
                    const res = await fetch("/api/orders", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ orderId: confirmOrderTarget.id, action: "CONFIRM_DELIVERY" }),
                    });
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok) {
                      showToast(data.error || "Could not confirm delivery", "error");
                    } else {
                      showToast(data.message || "Delivery confirmed!");
                      setOrders((prev) =>
                        prev.map((x) =>
                          x.id === confirmOrderTarget.id
                            ? {
                                ...x,
                                deliveryConfirmationStatus: "CUSTOMER_CONFIRMED",
                                deliveryConfirmationMethod: "CUSTOMER_WEBSITE",
                                deliveryConfirmedAt: data.order?.deliveryConfirmedAt || new Date().toISOString(),
                              }
                            : x
                        )
                      );
                      setConfirmOrderTarget(null);
                    }
                  } finally {
                    setConfirmBusy(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold"
              >
                {confirmBusy ? "Confirming..." : "Yes, I Received It"}
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === "profile" && (
        <form onSubmit={handleSaveProfile} className="bg-white border border-gray-200 rounded-2xl p-6 max-w-lg space-y-4 text-sm">
          <h3 className="font-bold text-lg text-gray-900">Profile &amp; Password</h3>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Full Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-xl" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Phone</label>
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-xl" />
          </div>
          <div className="border-t pt-4 space-y-3">
            <div className="text-xs font-bold text-gray-500 uppercase">Change Password (Optional)</div>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current Password"
              className="w-full px-3 py-2 border border-gray-200 rounded-xl"
            />
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New Password"
              className="w-full px-3 py-2 border border-gray-200 rounded-xl"
            />
          </div>
          <button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-xl text-sm">
            Save Changes
          </button>
        </form>
      )}
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="max-w-7xl mx-auto px-4 py-10">Loading account...</div>}>
      <AccountInner />
    </Suspense>
  );
}
