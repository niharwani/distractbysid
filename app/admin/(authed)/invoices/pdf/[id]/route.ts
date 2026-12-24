import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { invoices } from "@/lib/db/schema";
import { requireAdminOr401 } from "@/lib/auth/require-admin";
import { generateGstInvoicePdf } from "@/lib/invoices/pdf";
import { getSettings } from "@/lib/settings/queries";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdminOr401();
  } catch (err) {
    if (err instanceof Response) return err;
    throw err;
  }

  const { id: idStr } = await params;
  const id = Number.parseInt(idStr, 10);
  if (!Number.isFinite(id)) return new Response("not found", { status: 404 });

  const db = await getDb();
  const inv = await db.query.invoices.findFirst({ where: eq(invoices.id, id) });
  if (!inv) return new Response("not found", { status: 404 });
  if (inv.kind !== "domestic_gst") {
    // International invoices are hosted externally — redirect to the stored URL.
    if (inv.externalPdfKey && /^https?:\/\//i.test(inv.externalPdfKey)) {
      return Response.redirect(inv.externalPdfKey, 302);
    }
    return new Response("international invoice has no viewable PDF", { status: 400 });
  }

  const settings = await getSettings(db);
  const bytes = await generateGstInvoicePdf(inv, settings);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type":        "application/pdf",
      "Content-Disposition": `inline; filename="${inv.invoiceNumber}.pdf"`,
      "Cache-Control":       "private, no-store",
    },
  });
}
