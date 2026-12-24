"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { asc, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { homeBlocks } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth/require-admin";
import { DEFAULTS } from "@/lib/home-blocks/defaults";
import { BLOCK_KINDS, type BlockKind } from "@/lib/home-blocks/types";

// ─── helpers ──────────────────────────────────────────────────────

function s(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function n(fd: FormData, key: string, fallback: number): number {
  const v = Number.parseInt(s(fd, key), 10);
  return Number.isFinite(v) ? v : fallback;
}

function revalidateHome() {
  revalidatePath("/");
  revalidatePath("/admin/home");
}

// ─── actions ──────────────────────────────────────────────────────

export async function toggleBlock(id: number): Promise<void> {
  await requireAdmin();
  const db = await getDb();
  await db
    .update(homeBlocks)
    .set({ enabled: sql`CASE WHEN ${homeBlocks.enabled} = 1 THEN 0 ELSE 1 END`, updatedAt: sql`(unixepoch())` })
    .where(eq(homeBlocks.id, id));
  revalidateHome();
}

// Swap positions with the adjacent block in the given direction.
export async function moveBlock(id: number, direction: "up" | "down"): Promise<void> {
  await requireAdmin();
  const db = await getDb();

  const all = await db.select().from(homeBlocks).orderBy(asc(homeBlocks.position));
  const idx = all.findIndex((b) => b.id === id);
  if (idx < 0) return;
  const neighborIdx = direction === "up" ? idx - 1 : idx + 1;
  if (neighborIdx < 0 || neighborIdx >= all.length) return;

  const a = all[idx];
  const b = all[neighborIdx];

  // Swap positions via a temporary value to avoid conflicts.
  await db.update(homeBlocks).set({ position: -1 }).where(eq(homeBlocks.id, a.id));
  await db.update(homeBlocks).set({ position: a.position }).where(eq(homeBlocks.id, b.id));
  await db.update(homeBlocks).set({ position: b.position }).where(eq(homeBlocks.id, a.id));
  revalidateHome();
}

export async function resetBlock(id: number, kind: BlockKind): Promise<void> {
  await requireAdmin();
  if (!BLOCK_KINDS.includes(kind)) throw new Error("unknown kind");
  const db = await getDb();
  await db
    .update(homeBlocks)
    .set({ content: JSON.stringify(DEFAULTS[kind]), updatedAt: sql`(unixepoch())` })
    .where(eq(homeBlocks.id, id));
  revalidateHome();
  redirect(`/admin/home/${id}`);
}

// Kind-specific parsing dispatchers. Each one returns a strongly-typed
// content object which we stringify into the `content` column.

function parseHero(fd: FormData) {
  const images: unknown[] = [];
  for (let i = 0; i < 3; i++) {
    const src = s(fd, `img_${i}_src`);
    const caption = s(fd, `img_${i}_caption`);
    const tone = s(fd, `img_${i}_tone`) === "rose" ? "rose" : "moss";
    const size = n(fd, `img_${i}_size`, 280) === 340 ? 340 : 280;
    if (src || caption) images.push({ src, caption, tone, size });
  }
  return {
    eyebrow:             s(fd, "eyebrow"),
    title_lead:          s(fd, "title_lead"),
    title_em:            s(fd, "title_em"),
    title_trail:         s(fd, "title_trail"),
    body:                s(fd, "body"),
    cta_primary_label:   s(fd, "cta_primary_label"),
    cta_primary_href:    s(fd, "cta_primary_href"),
    cta_secondary_label: s(fd, "cta_secondary_label"),
    cta_secondary_href:  s(fd, "cta_secondary_href"),
    images,
  };
}

function parseCategoryGrid(fd: FormData) {
  const categories: unknown[] = [];
  for (let i = 0; i < 6; i++) {
    const name = s(fd, `cat_${i}_name`);
    const img  = s(fd, `cat_${i}_img`);
    const mat  = s(fd, `cat_${i}_mat`);
    const href = s(fd, `cat_${i}_href`);
    if (name || img) categories.push({ name, img, mat, href });
  }
  return {
    eyebrow: s(fd, "eyebrow"),
    title:   s(fd, "title"),
    categories,
  };
}

function parseFreshlyPicked(fd: FormData) {
  return {
    eyebrow:        s(fd, "eyebrow"),
    title:          s(fd, "title"),
    view_all_label: s(fd, "view_all_label"),
    view_all_href:  s(fd, "view_all_href"),
    limit:          n(fd, "limit", 4),
  };
}

function parseOutfitsTeaser(fd: FormData) {
  const placeholders: unknown[] = [];
  for (let i = 0; i < 3; i++) {
    const bg     = s(fd, `ph_${i}_bg`);
    const height = n(fd, `ph_${i}_height`, 300);
    const fill   = s(fd, `ph_${i}_fill`);
    if (bg || fill) placeholders.push({ bg, height, fill });
  }
  return {
    tagline:    s(fd, "tagline"),
    title_lead: s(fd, "title_lead"),
    title_em:   s(fd, "title_em"),
    body:       s(fd, "body"),
    cta_label:  s(fd, "cta_label"),
    cta_href:   s(fd, "cta_href"),
    placeholders,
  };
}

function parseTenets(fd: FormData) {
  const tenets: unknown[] = [];
  for (let i = 0; i < 3; i++) {
    const title = s(fd, `t_${i}_title`);
    const body  = s(fd, `t_${i}_body`);
    if (title || body) tenets.push({ title, body });
  }
  return { tenets };
}

function parseTestimonials(fd: FormData) {
  return {
    eyebrow: s(fd, "eyebrow"),
    title:   s(fd, "title"),
    limit:   n(fd, "limit", 6),
  };
}

export async function saveBlock(id: number, kind: BlockKind, fd: FormData): Promise<void> {
  await requireAdmin();
  if (!BLOCK_KINDS.includes(kind)) throw new Error("unknown kind");
  const db = await getDb();

  try {
    let data: unknown;
    switch (kind) {
      case "hero":           data = parseHero(fd); break;
      case "category_grid":  data = parseCategoryGrid(fd); break;
      case "freshly_picked": data = parseFreshlyPicked(fd); break;
      case "outfits_teaser": data = parseOutfitsTeaser(fd); break;
      case "tenets":         data = parseTenets(fd); break;
      case "testimonials":   data = parseTestimonials(fd); break;
    }

    await db
      .update(homeBlocks)
      .set({ content: JSON.stringify(data), updatedAt: sql`(unixepoch())` })
      .where(eq(homeBlocks.id, id));
    revalidateHome();
  } catch (err) {
    console.error("[saveBlock] failed:", err);
    throw err;
  }

  // Explicit redirect so the client sees unambiguous confirmation.
  redirect(`/admin/home/${id}?saved=1`);
}
