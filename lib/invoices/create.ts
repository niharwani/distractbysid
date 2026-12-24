import { eq, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { invoices, orderEvents, orders } from "../db/schema";
import { getSettings } from "../settings/queries";
import type { InvoiceItemSnapshot, InvoiceShipAddressSnapshot } from "./types";

export interface IssueGstInvoiceArgs {
  orderId:     number;
  gstRateBps?: number;         // Overrides DEFAULT_GST_RATE_BPS
  notes?:      string;
  createdBy:   string;          // admin email
}

export interface UploadInternationalArgs {
  orderId:         number;
  externalPdfKey:  string;      // URL or future R2 key
  currency:        string;      // "USD" | "EUR" | etc
  totalAmountPaise: number;     // final total in the foreign currency (as integer cents)
  invoiceNumberOverride?: string;
  notes?:          string;
  createdBy:       string;
}

// Shared: compute the next invoice number sequentially. Format "DT-INV-NNNNNN".
async function nextInvoiceNumber(db: Db): Promise<string> {
  const [{ cnt }] = await db
    .select({ cnt: sql<number>`COUNT(*)` })
    .from(invoices);
  return `DT-INV-${String(Number(cnt) + 1).padStart(6, "0")}`;
}

// Issue a domestic GST invoice. Snapshots everything the PDF needs from the
// order at issue time. GST is computed on (subtotal - discount + shipping).
export async function issueGstInvoice(db: Db, args: IssueGstInvoiceArgs) {
  const order = await db.query.orders.findFirst({
    where: eq(orders.id, args.orderId),
    with: { items: true },
  });
  if (!order) throw new Error("order not found");
  if (!order.items.length) throw new Error("order has no items");

  const settings = await getSettings(db);
  const isInterstate = (() => {
    // If shipping state is set and matches company state, intrastate.
    // Otherwise assume interstate (safer default for IGST).
    if (!order.shipState) return true;
    return order.shipState.trim().toLowerCase() !== settings.company_state.trim().toLowerCase();
  })();

  const gstRateBps = args.gstRateBps ?? settings.default_gst_rate_bps;
  const taxBaseP   = order.subtotalPaise - order.discountPaise + order.shippingPaise;
  const totalGstP  = Math.round((taxBaseP * gstRateBps) / 10_000);

  const cgst = isInterstate ? 0 : Math.round(totalGstP / 2);
  const sgst = isInterstate ? 0 : totalGstP - cgst;  // ensures halves sum to total
  const igst = isInterstate ? totalGstP : 0;

  const grandTotalPaise = taxBaseP + totalGstP;

  const invoiceNumber = await nextInvoiceNumber(db);

  const shipAddress: InvoiceShipAddressSnapshot = {
    name:    order.customerName,
    line1:   order.shipLine1,
    line2:   order.shipLine2 ?? undefined,
    city:    order.shipCity,
    state:   order.shipState ?? undefined,
    pincode: order.shipPincode,
    country: order.shipCountry,
    phone:   order.customerPhone ?? undefined,
  };

  const itemsSnapshot: InvoiceItemSnapshot[] = order.items.map((i) => ({
    name:             i.nameSnapshot,
    kind:             i.kindSnapshot,
    category:         i.categorySnapshot,
    qty:              i.qty,
    unit_price_paise: i.unitPricePaise,
    subtotal_paise:   i.subtotalPaise,
  }));

  const inserted = await db
    .insert(invoices)
    .values({
      orderId:          args.orderId,
      invoiceNumber,
      kind:             "domestic_gst",
      customerName:     order.customerName,
      customerEmail:    order.customerEmail,
      customerPhone:    order.customerPhone ?? null,
      shipAddressJson:  JSON.stringify(shipAddress),
      itemsJson:        JSON.stringify(itemsSnapshot),

      subtotalPaise:    order.subtotalPaise,
      shippingPaise:    order.shippingPaise,
      discountPaise:    order.discountPaise,
      gstRateBps,
      isInterstate:     isInterstate ? 1 : 0,
      cgstPaise:        cgst,
      sgstPaise:        sgst,
      igstPaise:        igst,
      totalPaise:       grandTotalPaise,
      currency:         "INR",

      notes:            args.notes ?? null,
    })
    .returning({ id: invoices.id });

  await db.insert(orderEvents).values({
    orderId:   args.orderId,
    kind:      "invoice",
    message:   `GST invoice issued (${invoiceNumber}, ₹${(grandTotalPaise / 100).toFixed(2)})`,
    createdBy: args.createdBy,
  });

  return { id: inserted[0].id, invoiceNumber };
}

// Record an international invoice uploaded by admin. No PDF generation; we
// just carry a reference (URL now, R2 key later).
export async function recordInternationalInvoice(db: Db, args: UploadInternationalArgs) {
  const order = await db.query.orders.findFirst({
    where: eq(orders.id, args.orderId),
    with: { items: true },
  });
  if (!order) throw new Error("order not found");

  const invoiceNumber = args.invoiceNumberOverride ?? await nextInvoiceNumber(db);

  const shipAddress: InvoiceShipAddressSnapshot = {
    name:    order.customerName,
    line1:   order.shipLine1,
    line2:   order.shipLine2 ?? undefined,
    city:    order.shipCity,
    state:   order.shipState ?? undefined,
    pincode: order.shipPincode,
    country: order.shipCountry,
    phone:   order.customerPhone ?? undefined,
  };

  const itemsSnapshot: InvoiceItemSnapshot[] = order.items.map((i) => ({
    name:             i.nameSnapshot,
    kind:             i.kindSnapshot,
    category:         i.categorySnapshot,
    qty:              i.qty,
    unit_price_paise: i.unitPricePaise,
    subtotal_paise:   i.subtotalPaise,
  }));

  const inserted = await db
    .insert(invoices)
    .values({
      orderId:          args.orderId,
      invoiceNumber,
      kind:             "international",
      customerName:     order.customerName,
      customerEmail:    order.customerEmail,
      customerPhone:    order.customerPhone ?? null,
      shipAddressJson:  JSON.stringify(shipAddress),
      itemsJson:        JSON.stringify(itemsSnapshot),

      subtotalPaise:    order.subtotalPaise,
      shippingPaise:    order.shippingPaise,
      discountPaise:    order.discountPaise,
      gstRateBps:       0,
      isInterstate:     0,
      cgstPaise:        0,
      sgstPaise:        0,
      igstPaise:        0,
      totalPaise:       args.totalAmountPaise,
      currency:         args.currency,

      externalPdfKey:   args.externalPdfKey,
      notes:            args.notes ?? null,
    })
    .returning({ id: invoices.id });

  await db.insert(orderEvents).values({
    orderId:   args.orderId,
    kind:      "invoice",
    message:   `International invoice uploaded (${invoiceNumber}, ${args.currency} ${(args.totalAmountPaise / 100).toFixed(2)})`,
    createdBy: args.createdBy,
  });

  return { id: inserted[0].id, invoiceNumber };
}
