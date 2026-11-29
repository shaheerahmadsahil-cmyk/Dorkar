import React from "react";
import Link from "next/link";
import { AlertCircle, ChevronRight } from "lucide-react";

export function Breadcrumbs({
  items,
}: {
  items: { label: string; href?: string }[];
}) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-500">
      <Link href="/" className="hover:text-[#15803D] font-medium transition-colors">
        Home
      </Link>
      {items.map((item, idx) => (
        <React.Fragment key={`${item.label}-${idx}`}>
          <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
          {item.href ? (
            <Link href={item.href} className="hover:text-[#15803D] font-medium transition-colors truncate max-w-[180px]">
              {item.label}
            </Link>
          ) : (
            <span className="font-semibold text-[#171717] truncate max-w-[220px]">{item.label}</span>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}

export function StatusBadge({
  status,
  tone,
}: {
  status: string;
  tone?: "success" | "warning" | "danger" | "neutral" | "info";
}) {
  const normalized = status.toUpperCase();
  const resolvedTone =
    tone ||
    (normalized.includes("APPROVED") ||
    normalized.includes("DELIVERED") ||
    normalized.includes("PAID") ||
    normalized.includes("AVAILABLE") ||
    normalized.includes("VERIFIED")
      ? "success"
      : normalized.includes("PENDING") ||
        normalized.includes("PROCESSING") ||
        normalized.includes("PACKED") ||
        normalized.includes("SHIPPED")
      ? "warning"
      : normalized.includes("REJECT") ||
        normalized.includes("SUSPEND") ||
        normalized.includes("CANCEL") ||
        normalized.includes("FAIL") ||
        normalized.includes("REFUND")
      ? "danger"
      : "neutral");

  const styles = {
    success: "bg-emerald-50 text-[#15803D] border-emerald-200",
    warning: "bg-amber-50 text-amber-800 border-amber-200",
    danger: "bg-red-50 text-red-700 border-red-200",
    info: "bg-blue-50 text-blue-700 border-blue-200",
    neutral: "bg-neutral-100 text-neutral-700 border-neutral-200",
  }[resolvedTone];

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${styles}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 sm:p-10 text-center space-y-3 shadow-xs">
      {icon && (
        <div className="w-12 h-12 rounded-2xl bg-[#F8FAFC] border border-[#E5E7EB] flex items-center justify-center mx-auto text-[#15803D]">
          {icon}
        </div>
      )}
      <h3 className="text-base font-bold text-[#171717]">{title}</h3>
      {description && <p className="text-xs sm:text-sm text-[#737373] max-w-md mx-auto">{description}</p>}
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-xs sm:text-sm font-medium flex items-center gap-2"
    >
      <AlertCircle className="w-4 h-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function LoadingGrid({ count = 4, heightClass = "h-64" }: { count?: number; heightClass?: string }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={`${heightClass} rounded-2xl bg-neutral-200/70 animate-pulse`} />
      ))}
    </div>
  );
}
