import ExcelJS from "exceljs";
import { requireAdminOr401 } from "@/lib/auth/require-admin";
import { COLUMNS } from "@/lib/bulk/types";

export const runtime = "nodejs";

// Download a sample XLSX with the canonical column headers + one example row.
// Admin can fill in rows and re-upload via /admin/bulk-upload.
export async function GET() {
  try {
    await requireAdminOr401();
  } catch (err) {
    if (err instanceof Response) return err;
    throw err;
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = "distract.t admin";
  const sheet = wb.addWorksheet("products");

  // Header row
  sheet.columns = (COLUMNS as readonly string[]).map((c) => ({ header: c, key: c, width: Math.max(14, c.length + 2) }));
  sheet.getRow(1).font = { bold: true };

  // Example row
  sheet.addRow({
    slug: "sample-bangle",
    name: "Sample bangle",
    category: "bangles",
    kind: "single",
    description: "A description of the piece. Supports line breaks.",
    status: "draft",
    price: "1250.00",
    compare_at_price: "",
    stock: "1",
    note: "just in",
    seo_title: "",
    seo_description: "",
    images: "https://example.com/a.jpg;https://example.com/b.jpg",
    image_alts: "front view;back view",
  });

  const buffer = await wb.xlsx.writeBuffer();
  return new Response(buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="distract-products-template.xlsx"`,
    },
  });
}
