export function formatBDT(amount: number): string {
  return `৳${Math.round(amount).toLocaleString("en-BD")}`;
}

export function slugify(text: string): string {
  const cleaned = text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (!cleaned) {
    return `item-${Date.now().toString(36)}`;
  }
  return cleaned;
}

export function calculateDiscountPercent(regularPrice: number, discountPrice?: number | null): number {
  if (!discountPrice || discountPrice >= regularPrice || regularPrice <= 0) return 0;
  return Math.round(((regularPrice - discountPrice) / regularPrice) * 100);
}

export function validateProductPricing(params: {
  regularPrice: number;
  discountPrice?: number | null;
  allowExtremeDiscount?: boolean;
}): {
  ok: boolean;
  error?: string;
  regularPrice: number;
  discountPrice: number | null;
  discountPercent: number;
  warning?: string;
} {
  const reg = Number(params.regularPrice);
  const disc =
    params.discountPrice !== undefined && params.discountPrice !== null && String(params.discountPrice) !== ""
      ? Number(params.discountPrice)
      : null;

  if (!Number.isFinite(reg) || reg <= 0) {
    return { ok: false, error: "Regular price must be greater than 0.", regularPrice: reg, discountPrice: disc, discountPercent: 0 };
  }
  if (disc !== null) {
    if (!Number.isFinite(disc) || disc <= 0) {
      return { ok: false, error: "Selling/discount price must be greater than 0.", regularPrice: reg, discountPrice: disc, discountPercent: 0 };
    }
    if (disc >= reg) {
      return { ok: false, error: "Discount price must be lower than the regular price.", regularPrice: reg, discountPrice: disc, discountPercent: 0 };
    }
  }

  const discountPercent = calculateDiscountPercent(reg, disc);
  if (discountPercent > 80 && !params.allowExtremeDiscount) {
    return {
      ok: false,
      error: `Suspicious discount (${discountPercent}% off: ${formatBDT(reg)} -> ${formatBDT(disc || 0)}). Discounts over 80% require explicit admin confirmation.`,
      regularPrice: reg,
      discountPrice: disc,
      discountPercent,
    };
  }

  return {
    ok: true,
    regularPrice: reg,
    discountPrice: disc,
    discountPercent,
    warning: discountPercent >= 50 ? `High discount (${discountPercent}% off)` : undefined,
  };
}
