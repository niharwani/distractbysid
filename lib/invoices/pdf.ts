import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { Invoice } from "../db/schema";
import type { InvoiceItemSnapshot, InvoiceShipAddressSnapshot } from "./types";
import type { Settings } from "../settings/types";

// A4 at 72 DPI = 595 x 842 pts
const PAGE_W = 595;
const PAGE_H = 842;
const MARGIN = 40;

const COL_DIM  = rgb(0.45, 0.42, 0.37);
const COL_INK  = rgb(0.12, 0.10, 0.08);
const COL_RULE = rgb(0.88, 0.85, 0.80);
const COL_ROSE = rgb(0.64, 0.25, 0.35);
const COL_MOSS = rgb(0.27, 0.38, 0.23);

function fmtINR(paise: number, currency = "INR"): string {
  const amount = paise / 100;
  if (currency === "INR") {
    return "₹ " + new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(amount);
  }
  return `${currency} ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(amount)}`;
}

// Number-to-Indian-words (very simplified; enough for amounts under 100 crore).
function numToIndianWords(n: number): string {
  if (n === 0) return "Zero";
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const scale = [
    { v: 10_000_000, name: "Crore" },
    { v: 100_000,    name: "Lakh" },
    { v: 1_000,      name: "Thousand" },
    { v: 100,        name: "Hundred" },
  ];

  const parts: string[] = [];
  let rem = Math.floor(n);

  for (const { v, name } of scale) {
    if (rem >= v) {
      const count = Math.floor(rem / v);
      parts.push(numToIndianWords(count), name);
      rem = rem % v;
    }
  }
  if (rem > 0) {
    if (parts.length) parts.push("and");
    if (rem < 20) parts.push(ones[rem]);
    else {
      parts.push(tens[Math.floor(rem / 10)]);
      if (rem % 10) parts.push(ones[rem % 10]);
    }
  }
  return parts.filter(Boolean).join(" ");
}

function rupeesInWords(paise: number): string {
  const rupees = Math.floor(paise / 100);
  const paisa  = paise % 100;
  let out = numToIndianWords(rupees) + " Rupees";
  if (paisa) out += ` and ${numToIndianWords(paisa)} Paise`;
  return out + " only";
}

function drawText(page: PDFPage, text: string, x: number, y: number, font: PDFFont, size = 10, color = COL_INK) {
  page.drawText(text, { x, y, size, font, color });
}

function drawRule(page: PDFPage, y: number) {
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, color: COL_RULE, thickness: 0.6 });
}

export async function generateGstInvoicePdf(inv: Invoice, settings: Settings): Promise<Uint8Array> {
  const ship = JSON.parse(inv.shipAddressJson) as InvoiceShipAddressSnapshot;
  const items = JSON.parse(inv.itemsJson) as InvoiceItemSnapshot[];

  const pdf = await PDFDocument.create();
  pdf.setTitle(`Invoice ${inv.invoiceNumber}`);
  pdf.setCreator(settings.company_display_name);
  pdf.setAuthor(settings.company_legal_name);

  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold    = await pdf.embedFont(StandardFonts.HelveticaBold);
  const oblique = await pdf.embedFont(StandardFonts.HelveticaOblique);

  const page = pdf.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - MARGIN;

  // ─── Header ────────────────────────────────────────────────
  drawText(page, "TAX INVOICE", MARGIN, y - 2, bold, 18, COL_INK);
  drawText(page, "GST compliant", MARGIN, y - 22, oblique, 9, COL_DIM);

  // Right-aligned company block
  const rightX = PAGE_W - MARGIN;
  const rightLines = [
    settings.company_display_name,
    settings.company_address_line1,
    ...(settings.company_address_line2 ? [settings.company_address_line2] : []),
    `${settings.company_city}, ${settings.company_state} ${settings.company_pincode}`,
    `GSTIN: ${settings.company_gstin}`,
    `PAN: ${settings.company_pan}`,
    `${settings.company_email} · ${settings.company_phone}`,
  ];
  let ry = y;
  for (const [i, line] of rightLines.entries()) {
    const font = i === 0 ? bold : regular;
    const size = i === 0 ? 12 : 9;
    const w = font.widthOfTextAtSize(line, size);
    drawText(page, line, rightX - w, ry - (i === 0 ? 2 : 12 + (i - 1) * 11), font, size, i === 0 ? COL_INK : COL_DIM);
  }

  y -= 80;
  drawRule(page, y);
  y -= 16;

  // ─── Invoice meta ────────────────────────────────────────────
  const meta: [string, string][] = [
    ["Invoice #",  inv.invoiceNumber],
    ["Issue date", new Date(inv.issuedAt * 1000).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })],
    ["Order",      `Order #${inv.orderId}`],
    ["Place of supply", inv.isInterstate ? "Inter-state (IGST)" : "Intra-state (CGST + SGST)"],
  ];
  const colW = (PAGE_W - 2 * MARGIN) / meta.length;
  meta.forEach(([k, v], i) => {
    const x = MARGIN + i * colW;
    drawText(page, k.toUpperCase(), x, y, regular, 8, COL_DIM);
    drawText(page, v, x, y - 13, bold, 10, COL_INK);
  });
  y -= 36;

  // ─── Bill to ────────────────────────────────────────────
  drawText(page, "BILL TO", MARGIN, y, regular, 8, COL_DIM);
  y -= 13;
  drawText(page, inv.customerName, MARGIN, y, bold, 11, COL_INK);
  y -= 13;
  drawText(page, inv.customerEmail, MARGIN, y, regular, 10, COL_DIM);
  y -= 12;
  if (inv.customerPhone) {
    drawText(page, inv.customerPhone, MARGIN, y, regular, 10, COL_DIM);
    y -= 12;
  }
  drawText(page, ship.line1, MARGIN, y, regular, 10, COL_DIM);
  y -= 11;
  if (ship.line2) { drawText(page, ship.line2, MARGIN, y, regular, 10, COL_DIM); y -= 11; }
  drawText(page, `${ship.city}${ship.state ? `, ${ship.state}` : ""} ${ship.pincode}`, MARGIN, y, regular, 10, COL_DIM);
  y -= 11;
  drawText(page, ship.country, MARGIN, y, regular, 10, COL_DIM);
  y -= 24;

  // ─── Items table ────────────────────────────────────────────
  const tableY = y;
  const COL = { desc: MARGIN + 0, qty: 320, unit: 380, amount: 470 };
  drawRule(page, y + 4);
  drawText(page, "ITEM",      COL.desc,                                       y - 10, bold, 9, COL_DIM);
  drawText(page, "QTY",       COL.qty  - regular.widthOfTextAtSize("QTY",  9) + 20, y - 10, bold, 9, COL_DIM);
  drawText(page, "UNIT",      COL.unit - regular.widthOfTextAtSize("UNIT", 9) + 70, y - 10, bold, 9, COL_DIM);
  drawText(page, "AMOUNT",    PAGE_W - MARGIN - regular.widthOfTextAtSize("AMOUNT", 9), y - 10, bold, 9, COL_DIM);
  y -= 22;
  drawRule(page, y);
  y -= 6;

  for (const item of items) {
    const unitStr = fmtINR(item.unit_price_paise, inv.currency);
    const amtStr  = fmtINR(item.subtotal_paise, inv.currency);
    const qtyStr  = String(item.qty);

    drawText(page, item.name, COL.desc, y, regular, 10, COL_INK);
    if (item.kind || item.category) {
      drawText(page, [item.category, item.kind].filter(Boolean).join(" · "), COL.desc, y - 11, regular, 8, COL_DIM);
    }
    const qtyW  = regular.widthOfTextAtSize(qtyStr, 10);
    const unitW = regular.widthOfTextAtSize(unitStr, 10);
    const amtW  = regular.widthOfTextAtSize(amtStr, 10);
    drawText(page, qtyStr,  COL.qty  + 20 - qtyW,  y, regular, 10, COL_INK);
    drawText(page, unitStr, COL.unit + 70 - unitW, y, regular, 10, COL_INK);
    drawText(page, amtStr,  PAGE_W - MARGIN - amtW, y, regular, 10, COL_INK);

    y -= 24;
    drawRule(page, y);
    y -= 6;
  }

  // ─── Totals ────────────────────────────────────────────
  const totalsX = PAGE_W - MARGIN - 220;
  function totalLine(label: string, amount: string, strong = false) {
    const font = strong ? bold : regular;
    const size = strong ? 11 : 10;
    const color = strong ? COL_INK : COL_DIM;
    drawText(page, label, totalsX, y, font, size, color);
    const w = font.widthOfTextAtSize(amount, size);
    drawText(page, amount, PAGE_W - MARGIN - w, y, font, size, COL_INK);
    y -= strong ? 18 : 14;
  }

  y -= 8;
  totalLine("Subtotal", fmtINR(inv.subtotalPaise, inv.currency));
  if (inv.shippingPaise) totalLine("Shipping", fmtINR(inv.shippingPaise, inv.currency));
  if (inv.discountPaise) totalLine("Discount", "−" + fmtINR(inv.discountPaise, inv.currency));
  const gstPct = (inv.gstRateBps / 100).toFixed(2) + "%";
  if (inv.isInterstate && inv.igstPaise) {
    totalLine(`IGST (${gstPct})`, fmtINR(inv.igstPaise, inv.currency));
  } else if (inv.cgstPaise || inv.sgstPaise) {
    totalLine(`CGST (${(inv.gstRateBps / 200).toFixed(2)}%)`, fmtINR(inv.cgstPaise, inv.currency));
    totalLine(`SGST (${(inv.gstRateBps / 200).toFixed(2)}%)`, fmtINR(inv.sgstPaise, inv.currency));
  }
  y -= 2;
  drawRule(page, y + 10);
  totalLine("Grand total", fmtINR(inv.totalPaise, inv.currency), true);

  // ─── In words ────────────────────────────────────────────
  y -= 4;
  drawText(page, "Amount in words:", MARGIN, y, regular, 9, COL_DIM);
  y -= 12;
  const words = rupeesInWords(inv.totalPaise);
  // Wrap if long
  const maxCharsPerLine = 90;
  const lines: string[] = [];
  let remaining = words;
  while (remaining.length > maxCharsPerLine) {
    const brk = remaining.lastIndexOf(" ", maxCharsPerLine);
    lines.push(remaining.slice(0, brk));
    remaining = remaining.slice(brk + 1);
  }
  lines.push(remaining);
  for (const line of lines) {
    drawText(page, line, MARGIN, y, bold, 10, COL_INK);
    y -= 13;
  }

  // ─── Footer ────────────────────────────────────────────
  const footerY = MARGIN + 40;
  page.drawLine({ start: { x: MARGIN, y: footerY + 12 }, end: { x: PAGE_W - MARGIN, y: footerY + 12 }, color: COL_RULE, thickness: 0.6 });
  drawText(page, `Thank you for shopping with ${settings.company_display_name}.`, MARGIN, footerY, oblique, 10, COL_ROSE);
  drawText(page, "Hand-wrapped, one of one. Dispatch in 7–10 days.", MARGIN, footerY - 12, oblique, 9, COL_MOSS);
  const footRight = `${settings.company_website} · ${settings.company_email}`;
  const footRightW = regular.widthOfTextAtSize(footRight, 9);
  drawText(page, footRight, PAGE_W - MARGIN - footRightW, footerY, regular, 9, COL_DIM);

  return pdf.save();
}
