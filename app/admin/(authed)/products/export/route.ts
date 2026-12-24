import ExcelJS from "exceljs";
import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { mediaAssets, productMedia, products } from "@/lib/db/schema";
import { requireAdminOr401 } from "@/lib/auth/require-admin";
import { COLUMNS } from "@/lib/bulk/types";

export const runtime = "nodejs";

// Export the full product catalogue as XLSX matching the bulk-upload column shape.
// Re-importing this file produces zero changes if nothing was edited (idempotent).
export async function GET() {
  try {
    await requireAdminOr401();
  } catch (err) {
    if (err instanceof Response) return err;
    throw err;
  }

  const db = await getDb();
  const all = await db.query.products.findMany({
    with: {
      media: {
        with: { asset: true },
        orderBy: (pm, { desc: d, asc: a }) => [d(pm.isPrimary), a(pm.sort)],
      },
    },
    orderBy: (p, { asc: a }) => [a(p.slug)],
  });

  const wb = new ExcelJS.Workbook();
  wb.creator = "distract.t admin";
  const sheet = wb.addWorksheet("products");

  sheet.columns = (COLUMNS as readonly string[]).map((c) => ({ header: c, key: c, width: Math.max(14, c.length + 2) }));
  sheet.getRow(1).font = { bold: true };

  for (const p of all) {
    const urls = p.media.map((m) => m.asset?.storageKey).filter(Boolean) as string[];
    const alts = p.media.map((m) => m.asset?.alt ?? "") as string[];
    sheet.addRow({
      slug:             p.slug,
      name:             p.name,
      category:         p.category,
      kind:             p.kind ?? "",
      description:      p.description ?? "",
      status:           p.status,
      price:            (p.pricePaise / 100).toFixed(2),
      compare_at_price: p.compareAtPaise != null ? (p.compareAtPaise / 100).toFixed(2) : "",
      stock:            p.stock,
      note:             p.note ?? "",
      seo_title:        p.seoTitle ?? "",
      seo_description:  p.seoDesc ?? "",
      images:           urls.join(";"),
      image_alts:       alts.join(";"),
    });
  }

  const buffer = await wb.xlsx.writeBuffer();
  const date = new Date().toISOString().slice(0, 10);
  return new Response(buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="distract-products-${date}.xlsx"`,
    },
  });
}
