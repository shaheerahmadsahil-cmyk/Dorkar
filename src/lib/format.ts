export function formatBDT(amount: number): string {
  return `৳${Math.round(amount).toLocaleString("en-BD")}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function calculateDiscountPercent(regularPrice: number, discountPrice?: number | null): number {
  if (!discountPrice || discountPrice >= regularPrice || regularPrice <= 0) return 0;
  return Math.round(((regularPrice - discountPrice) / regularPrice) * 100);
}
