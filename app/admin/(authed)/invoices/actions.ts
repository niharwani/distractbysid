"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { invoices, orderEvents } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth/require-admin";
import { issueGstInvoice, recordInternationalInvoice } from "@/lib/invoices/create";
import { generateGstInvoicePdf } from "@/lib/invoices/pdf";
import { getSettings } from "@/lib/settings/queries";
import { getEmailProvider } from "@/lib/email";

function s(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}
function rupeesToPaise(v: string): number {
  const n = Number.parseFloat(v.replace(/,/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

export async function issueGstInvoiceAction(orderId: number, fd: FormData): Promise<void> {
  const session = await requireAdmin();
  const db = await getDb();

  const gstStr   = s(fd, "gst_rate_bps");
  const notes    = s(fd, "notes");
  const gstBps   = gstStr ? Number.parseInt(gstStr, 10) : undefined;
  const autoSend = fd.get("auto_send") === "on";

  const { id } = await issueGstInvoice(db, {
    orderId,
    gstRateBps: gstBps,
    notes: notes || undefined,
    createdBy: session.email,
  });

  if (autoSend) await sendInvoiceEmailInternal(id, session.email);

  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/invoices");
  redirect(`/admin/invoices/${id}`);
}

export async function uploadInternationalInvoiceAction(orderId: number, fd: FormData): Promise<void> {
  const session = await requireAdmin();
  const db = await getDb();

  const url      = s(fd, "pdf_url");
  const currency = s(fd, "currency").toUpperCase() || "USD";
  const amount   = rupeesToPaise(s(fd, "amount"));  // reuses the parser — returns cents in foreign currency
  const number   = s(fd, "invoice_number") || undefined;
  const notes    = s(fd, "notes");
  const autoSend = fd.get("auto_send") === "on";

  if (!url) throw new Error("PDF URL is required");
  if (!/^https?:\/\//i.test(url)) throw new Error("PDF URL must start with http:// or https://");
  if (amount <= 0) throw new Error("Amount is required");

  const { id } = await recordInternationalInvoice(db, {
    orderId,
    externalPdfKey:   url,
    currency,
    totalAmountPaise: amount,
    invoiceNumberOverride: number,
    notes: notes || undefined,
    createdBy: session.email,
  });

  // Auto-email on upload (as specified in Phase 6 scope). Gracefully no-op if
  // no email provider is configured.
  if (autoSend) await sendInvoiceEmailInternal(id, session.email);

  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/invoices");
  redirect(`/admin/invoices/${id}`);
}

export async function sendInvoiceEmail(invoiceId: number): Promise<void> {
  const session = await requireAdmin();
  await sendInvoiceEmailInternal(invoiceId, session.email);
  revalidatePath(`/admin/invoices/${invoiceId}`);
}

async function sendInvoiceEmailInternal(invoiceId: number, actor: string): Promise<void> {
  const db = await getDb();
  const inv = await db.query.invoices.findFirst({ where: eq(invoices.id, invoiceId) });
  if (!inv) throw new Error("invoice not found");

  const provider = await getEmailProvider();
  const settings = await getSettings(db);

  try {
    if (inv.kind === "domestic_gst") {
      // Regenerate PDF from the snapshot and attach.
      const pdfBytes = await generateGstInvoicePdf(inv, settings);
      const subject = `Your invoice — ${inv.invoiceNumber}`;
      const html = `
        <p>Hi ${escapeHtml(inv.customerName)},</p>
        <p>Thank you for your order. Your tax invoice is attached — reference <strong>${inv.invoiceNumber}</strong>.</p>
        <p style="color: #6a5d4b">Hand-wrapped, one of one. We'll dispatch within 7–10 days.</p>
        <p>— ${escapeHtml(settings.company_display_name)}</p>
      `;
      await provider.send({
        to: inv.customerEmail,
        subject,
        html,
        from: settings.email_from,
        attachments: [{
          filename:    `${inv.invoiceNumber}.pdf`,
          content:     pdfBytes,
          contentType: "application/pdf",
        }],
      });
    } else {
      // International — PDF is at an external URL. Include it as a link.
      const subject = `Your invoice — ${inv.invoiceNumber}`;
      const html = `
        <p>Hi ${escapeHtml(inv.customerName)},</p>
        <p>Your invoice is available here: <a href="${escapeAttr(inv.externalPdfKey ?? "")}">${escapeHtml(inv.invoiceNumber)}.pdf</a></p>
        <p style="color: #6a5d4b">Order reference: order #${inv.orderId}</p>
        <p>— ${escapeHtml(settings.company_display_name)}</p>
      `;
      await provider.send({
        to: inv.customerEmail,
        subject,
        html,
        from: settings.email_from,
      });
    }

    await db
      .update(invoices)
      .set({
        lastSentAt:    sql`(unixepoch())`,
        lastSentTo:    inv.customerEmail,
        sendCount:     sql`${invoices.sendCount} + 1`,
        lastSendError: null,
        updatedAt:     sql`(unixepoch())`,
      })
      .where(eq(invoices.id, invoiceId));

    await db.insert(orderEvents).values({
      orderId:   inv.orderId,
      kind:      "invoice",
      message:   `Invoice ${inv.invoiceNumber} emailed to ${inv.customerEmail}${provider.name === "none" ? " (logged only — no email provider configured)" : ""}`,
      createdBy: actor,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await db
      .update(invoices)
      .set({ lastSendError: msg, updatedAt: sql`(unixepoch())` })
      .where(eq(invoices.id, invoiceId));

    await db.insert(orderEvents).values({
      orderId:   inv.orderId,
      kind:      "invoice",
      message:   `Invoice email FAILED (${msg})`,
      createdBy: actor,
    });
    throw err;
  }
}

export async function deleteInvoice(invoiceId: number): Promise<void> {
  const session = await requireAdmin();
  const db = await getDb();
  const inv = await db.query.invoices.findFirst({ where: eq(invoices.id, invoiceId) });
  if (!inv) return;

  await db.delete(invoices).where(eq(invoices.id, invoiceId));
  await db.insert(orderEvents).values({
    orderId:   inv.orderId,
    kind:      "invoice",
    message:   `Invoice ${inv.invoiceNumber} deleted`,
    createdBy: session.email,
  });
  revalidatePath(`/admin/orders/${inv.orderId}`);
  revalidatePath("/admin/invoices");
  redirect("/admin/invoices");
}

// — html helpers —
function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]!));
}
function escapeAttr(s: string): string {
  return escapeHtml(s);
}
