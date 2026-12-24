// Default content for each block kind — used to seed home_blocks and to
// reset a block to defaults via the admin UI. Mirrors the hand-coded home
// page that shipped with the original design.

import type {
  CategoryGridContent,
  FreshlyPickedContent,
  HeroContent,
  OutfitsTeaserContent,
  TenetsContent,
  TestimonialsContent,
} from "./types";

export const HERO_DEFAULT: HeroContent = {
  eyebrow: "once upon a bangle…",
  title_lead: "a little garden of",
  title_em: "vintage",
  title_trail: "treasures",
  body: "Hand-painted bangles, beaded purses, charm necklaces and now outfits — each found, sketched into the collection and sent to just one home.",
  cta_primary_label: "SHOP THE DRAWER",
  cta_primary_href: "/shop",
  cta_secondary_label: "SHOP OUTFITS",
  cta_secondary_href: "/outfits",
  images: [
    { src: "/assets/0e09bae9dedb3961b93af127335bb61b.jpg", caption: "beaded purse ~ one of one", tone: "moss", size: 280 },
    { src: "/assets/8d62826cfdd3d333edd2d915e20e0b86.jpg", caption: "just in!",                  tone: "rose", size: 340 },
    { src: "/assets/957cade635d11b603b04e0d090ceed3c.jpg", caption: "the last peony one",        tone: "moss", size: 280 },
  ],
};

export const CATEGORY_GRID_DEFAULT: CategoryGridContent = {
  eyebrow: "wander the garden",
  title: "shop by treasure",
  categories: [
    { name: "bangles",   img: "/assets/8d62826cfdd3d333edd2d915e20e0b86.jpg", mat: "#f4e1dc", href: "/shop?cat=bangles" },
    { name: "cuffs",     img: "/assets/957cade635d11b603b04e0d090ceed3c.jpg", mat: "#e6ecd3", href: "/shop?cat=cuffs" },
    { name: "necklaces", img: "/assets/56357ec93dbc6ca04b64f1ecf968c95e.jpg", mat: "#f4e1dc", href: "/shop?cat=necklaces" },
    { name: "earrings",  img: "/assets/bc49360a3272662ef17d3e817efad63a.jpg", mat: "#e6ecd3", href: "/shop?cat=earrings" },
    { name: "bags",      img: "/assets/0e09bae9dedb3961b93af127335bb61b.jpg", mat: "#f4e1dc", href: "/shop?cat=bags" },
    { name: "bundles",   img: "/assets/8d62826cfdd3d333edd2d915e20e0b86.jpg", mat: "#e6ecd3", href: "/shop?cat=bundles" },
  ],
};

export const FRESHLY_PICKED_DEFAULT: FreshlyPickedContent = {
  eyebrow: "freshly picked",
  title: "just in",
  view_all_label: "VIEW ALL",
  view_all_href: "/shop",
  limit: 4,
};

export const OUTFITS_TEASER_DEFAULT: OutfitsTeaserContent = {
  tagline: "new! →",
  title_lead: "outfits for a",
  title_em: "garden party",
  body: "Vintage dresses, blouses and sets — each styled with the bangles and bags that belong with it. Shop the whole look or just the piece you love.",
  cta_label: "EXPLORE OUTFITS",
  cta_href: "/outfits",
  placeholders: [
    { bg: "var(--surface-blush)",    height: 300, fill: "#e3a6b2" },
    { bg: "var(--surface-pistachio)", height: 360, fill: "#9bb08a" },
    { bg: "var(--surface-blush)",    height: 300, fill: "#fbf5ee" },
  ],
};

export const TENETS_DEFAULT: TenetsContent = {
  tenets: [
    { title: "one of one",       body: "Every piece is single. Once it's gone, it's gone." },
    { title: "wrapped by hand",  body: "Dispatch in 7–10 days. No urgent orders, please." },
    { title: "bundles",          body: "Can't choose? Ask for a stack picked around your colours." },
  ],
};

export const TESTIMONIALS_DEFAULT: TestimonialsContent = {
  eyebrow: "garden notes",
  title:   "what they&rsquo;re saying",
  limit:   6,
};

export const DEFAULTS = {
  hero:            HERO_DEFAULT,
  category_grid:   CATEGORY_GRID_DEFAULT,
  freshly_picked:  FRESHLY_PICKED_DEFAULT,
  outfits_teaser:  OUTFITS_TEASER_DEFAULT,
  tenets:          TENETS_DEFAULT,
  testimonials:    TESTIMONIALS_DEFAULT,
} as const;
