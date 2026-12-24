// Fixed set of home-page block kinds. Adding a new kind means:
//   1. Add to BlockKind union + BlockContent map here
//   2. Add default content in defaults.ts
//   3. Add a renderer in components/home-blocks/<kind>.tsx
//   4. Wire it in app/page.tsx renderBlock()
//   5. Add an editor in app/admin/(authed)/home/_editors/<kind>.tsx
//
// Admin can toggle/reorder/edit but can't add new kinds — the design is
// intentional. If the brand needs a new section type, that's a code change.

export type BlockKind =
  | "hero"
  | "category_grid"
  | "freshly_picked"
  | "outfits_teaser"
  | "tenets"
  | "testimonials";

export const BLOCK_KINDS: BlockKind[] = [
  "hero",
  "category_grid",
  "freshly_picked",
  "outfits_teaser",
  "tenets",
  "testimonials",
];

export const BLOCK_LABELS: Record<BlockKind, string> = {
  hero:            "Hero",
  category_grid:   "Shop-by-treasure grid",
  freshly_picked:  "Just in",
  outfits_teaser:  "Outfits teaser",
  tenets:          "Three tenets",
  testimonials:    "Testimonials",
};

// ─── Content shapes (one per kind) ────────────────────────────────

export interface HeroContent {
  eyebrow: string;
  title_lead: string;      // "a little garden of"
  title_em: string;        // "vintage" (rendered in moss)
  title_trail: string;     // "treasures"
  body: string;
  cta_primary_label: string;
  cta_primary_href: string;
  cta_secondary_label: string;
  cta_secondary_href: string;
  images: { src: string; caption: string; tone: "rose" | "moss"; size: 280 | 340 }[];  // typically 3
}

export interface CategoryGridContent {
  eyebrow: string;
  title: string;
  categories: { name: string; img: string; mat: string; href: string }[];
}

export interface FreshlyPickedContent {
  eyebrow: string;
  title: string;
  view_all_label: string;
  view_all_href: string;
  limit: number;           // how many products to show (4 by default)
}

export interface OutfitsTeaserContent {
  tagline: string;         // "new! →" hand-written note
  title_lead: string;
  title_em: string;
  body: string;
  cta_label: string;
  cta_href: string;
  placeholders: { bg: string; height: number; fill: string }[];  // 3 dress silhouettes
}

export interface TenetsContent {
  tenets: { title: string; body: string }[];  // 3 cards
}

export interface TestimonialsContent {
  eyebrow: string;
  title: string;
  // How many active store-wide testimonials to pull. Admin controls content
  // through /admin/testimonials — this block just sets copy + how many.
  limit: number;
}

// Discriminated union for strict render-side typing
export type BlockContent =
  | { kind: "hero";            data: HeroContent }
  | { kind: "category_grid";   data: CategoryGridContent }
  | { kind: "freshly_picked";  data: FreshlyPickedContent }
  | { kind: "outfits_teaser";  data: OutfitsTeaserContent }
  | { kind: "tenets";          data: TenetsContent }
  | { kind: "testimonials";    data: TestimonialsContent };

// A row from `home_blocks` with its content parsed and tagged by kind.
export interface ParsedHomeBlock {
  id: number;
  position: number;
  enabled: boolean;
  block: BlockContent;
}
