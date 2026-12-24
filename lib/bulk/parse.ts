import ExcelJS from "exceljs";
import { parse as parseCsv } from "csv-parse/sync";
import { COLUMNS, type ColumnName, type RawProductRow } from "./types";

// Normalise an arbitrary header string to a canonical ColumnName (or null if unknown).
function matchHeader(raw: string): ColumnName | null {
  const key = raw.trim().toLowerCase().replace(/[\s\-]+/g, "_");
  if ((COLUMNS as readonly string[]).includes(key)) return key as ColumnName;

  // Common aliases
  const aliases: Record<string, ColumnName> = {
    product_name: "name",
    title: "name",
    url_slug: "slug",
    handle: "slug",
    price_inr: "price",
    price_rupees: "price",
    price_rs: "price",
    compare_price: "compare_at_price",
    compare_at: "compare_at_price",
    stock_qty: "stock",
    quantity: "stock",
    description_long: "description",
    meta_title: "seo_title",
    meta_description: "seo_description",
    seo_desc: "seo_description",
    image_urls: "images",
    media: "images",
    image_url: "images",
    photos: "images",
    alts: "image_alts",
    image_alt: "image_alts",
  };
  return aliases[key] ?? null;
}

interface ParsedSheet {
  rows: RawProductRow[];
  unknownHeaders: string[];
}

export async function parseXlsx(buffer: ArrayBuffer): Promise<ParsedSheet> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const sheet = wb.worksheets[0];
  if (!sheet) return { rows: [], unknownHeaders: [] };

  // First row = headers
  const headerRow = sheet.getRow(1);
  const headerMap: (ColumnName | null)[] = [];
  const unknownHeaders: string[] = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, colNum) => {
    const raw = cellText(cell.value);
    const matched = raw ? matchHeader(raw) : null;
    headerMap[colNum - 1] = matched;
    if (raw && !matched) unknownHeaders.push(raw);
  });

  const rows: RawProductRow[] = [];
  sheet.eachRow({ includeEmpty: false }, (row, rowIndex) => {
    if (rowIndex === 1) return; // skip header
    const r: RawProductRow = { rowNumber: rowIndex - 1 };
    let hasAny = false;
    row.eachCell({ includeEmpty: true }, (cell, colNum) => {
      const col = headerMap[colNum - 1];
      if (!col) return;
      const v = cellText(cell.value);
      if (v) {
        (r as unknown as Record<string, unknown>)[col] = v;
        hasAny = true;
      }
    });
    if (hasAny) rows.push(r);
  });

  return { rows, unknownHeaders };
}

export function parseCsvBuffer(buffer: ArrayBuffer): ParsedSheet {
  const text = new TextDecoder().decode(buffer);
  const records = parseCsv(text, {
    columns: (header: string[]) => header.map((h) => matchHeader(h) ?? `__${h}`),
    skip_empty_lines: true,
    trim: true,
    relax_quotes: true,
  }) as Record<string, string>[];

  const unknownHeaders: string[] = [];
  const rows: RawProductRow[] = records.map((rec, i) => {
    const r: RawProductRow = { rowNumber: i + 1 };
    for (const [k, v] of Object.entries(rec)) {
      if (k.startsWith("__")) {
        unknownHeaders.push(k.slice(2));
        continue;
      }
      if (v && typeof v === "string") (r as unknown as Record<string, unknown>)[k] = v;
    }
    return r;
  });

  return { rows, unknownHeaders: Array.from(new Set(unknownHeaders)) };
}

// Convert any ExcelJS cell value shape into a plain trimmed string.
function cellText(value: ExcelJS.CellValue): string {
  if (value == null) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    const anyVal = value as { text?: string; result?: unknown; richText?: { text: string }[] };
    if (anyVal.richText) return anyVal.richText.map((r) => r.text).join("").trim();
    if (anyVal.text) return String(anyVal.text).trim();
    if (anyVal.result != null) return String(anyVal.result).trim();
  }
  return "";
}

export async function parseByFilename(filename: string, buffer: ArrayBuffer): Promise<ParsedSheet> {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".csv")) return parseCsvBuffer(buffer);
  return parseXlsx(buffer);
}
