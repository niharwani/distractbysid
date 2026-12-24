// Shape of a parsed row after header normalisation.
// All fields are strings as read from the sheet; the validator casts them.
export interface RawProductRow {
  rowNumber: number;               // 1-indexed position in the source sheet (header excluded)
  slug?: string;
  name?: string;
  category?: string;
  kind?: string;
  description?: string;
  status?: string;
  price?: string;                  // rupees
  compare_at_price?: string;       // rupees
  stock?: string;
  note?: string;
  seo_title?: string;
  seo_description?: string;
  images?: string;                 // semicolon-separated URLs
  image_alts?: string;             // semicolon-separated alts (parallel to images)
}

export interface ValidatedProductRow {
  rowNumber: number;
  action: "new" | "update" | "error";
  errors: string[];
  parsed: {
    slug: string;
    name: string;
    category: string;
    kind: string | null;
    description: string | null;
    status: "draft" | "active" | "archived";
    pricePaise: number;
    compareAtPaise: number | null;
    stock: number;
    note: string | null;
    seoTitle: string | null;
    seoDesc: string | null;
    images: { url: string; alt: string | null }[];
  };
  existingProductId?: number;      // set when action = "update"
}

export interface BulkPreviewSummary {
  total: number;
  new: number;
  update: number;
  errored: number;
}

export const PRODUCT_CATEGORIES = new Set([
  "bangles", "cuffs", "necklaces", "earrings", "bags", "bundles", "outfits",
]);

export const PRODUCT_STATUSES = new Set(["draft", "active", "archived"]);

// Canonical column names — we accept common variants via aliasing in parse().
export const COLUMNS = [
  "slug",
  "name",
  "category",
  "kind",
  "description",
  "status",
  "price",
  "compare_at_price",
  "stock",
  "note",
  "seo_title",
  "seo_description",
  "images",
  "image_alts",
] as const;

export type ColumnName = (typeof COLUMNS)[number];
