import { NextRequest, NextResponse } from "next/server";
import Papa from "papaparse";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { calculateDiscountPercent, slugify } from "@/lib/format";

interface CsvProductRow {
  name?: string;
  nameBn?: string;
  sku?: string;
  categorySlug?: string;
  brandSlug?: string;
  regularPrice?: string;
  discountPrice?: string;
  stock?: string;
  unit?: string;
  description?: string;
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const { csvText } = await req.json();
    if (!csvText || typeof csvText !== "string") {
      return NextResponse.json({ error: "CSV content is required." }, { status: 400 });
    }

    const parsed = Papa.parse<CsvProductRow>(csvText, { header: true, skipEmptyLines: true });
    if (parsed.errors.length > 0 && parsed.data.length === 0) {
      return NextResponse.json({ error: "Invalid CSV format." }, { status: 400 });
    }

    const categories = await prisma.category.findMany();
    const brands = await prisma.brand.findMany();
    const fallbackCategory = categories[0];
    if (!fallbackCategory) {
      return NextResponse.json({ error: "No categories found." }, { status: 400 });
    }

    let createdCount = 0;
    for (const row of parsed.data) {
      if (!row.name || !row.regularPrice) continue;
      const regularPrice = Number(row.regularPrice);
      if (Number.isNaN(regularPrice) || regularPrice <= 0) continue;

      const discountPrice = row.discountPrice ? Number(row.discountPrice) : null;
      const cat = categories.find((c) => c.slug === row.categorySlug?.trim()) || fallbackCategory;
      const brand = brands.find((b) => b.slug === row.brandSlug?.trim()) || null;
      const sku = row.sku?.trim() || `DRK-BULK-${Date.now()}-${createdCount}`;
      const slug = `${slugify(row.name)}-${Math.floor(100 + Math.random() * 900)}`;

      await prisma.product.upsert({
        where: { sku },
        update: {
          name: row.name.trim(),
          nameBn: row.nameBn?.trim() || null,
          regularPrice,
          discountPrice,
          discountPercent: calculateDiscountPercent(regularPrice, discountPrice),
          stock: Number(row.stock ?? 20),
          unit: row.unit?.trim() || "1 pc",
          description: row.description?.trim() || row.name.trim(),
        },
        create: {
          name: row.name.trim(),
          nameBn: row.nameBn?.trim() || null,
          slug,
          sku,
          description: row.description?.trim() || row.name.trim(),
          regularPrice,
          discountPrice,
          discountPercent: calculateDiscountPercent(regularPrice, discountPrice),
          stock: Number(row.stock ?? 20),
          unit: row.unit?.trim() || "1 pc",
          images: ["/images/products/aci-pure-miniket-rice-5kg.svg"],
          categoryId: cat.id,
          brandId: brand?.id ?? null,
          isNewArrival: true,
        },
      });
      createdCount++;
    }

    return NextResponse.json({ createdCount, message: `Imported ${createdCount} products successfully.` });
  } catch (err) {
    console.error("Bulk upload error:", err);
    return NextResponse.json({ error: "Bulk CSV upload failed." }, { status: 500 });
  }
}
