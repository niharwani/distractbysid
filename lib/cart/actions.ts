"use server";

import { revalidatePath } from "next/cache";
import { readCart, writeCart, clearCart, writeDiscountCode } from "./cookie";

// Mutations on the cart cookie. Kept intentionally small — all pricing and
// availability resolution lives in resolve.ts and happens server-side on every
// render, so cookie mutations don't need to validate pricing.

// Each distinct (product, variant) pair is its own cart line. Picking a
// different size/colour creates a new line instead of merging with any
// existing product-level line.
function sameLine(a: { pid: number; vid?: number | null }, b: { pid: number; vid?: number | null }): boolean {
  return a.pid === b.pid && (a.vid ?? null) === (b.vid ?? null);
}

export async function addToBag(productId: number, qty: number = 1, variantId: number | null = null): Promise<void> {
  if (!Number.isFinite(productId) || productId <= 0) throw new Error("bad product id");
  const cart = await readCart();
  const needle = { pid: productId, vid: variantId ?? null };

  const existing = cart.find((c) => sameLine(c, needle));
  if (existing) {
    existing.q = Math.min(99, existing.q + qty);
  } else {
    cart.push({ pid: productId, q: Math.max(1, Math.min(99, qty)), vid: variantId ?? null });
  }

  await writeCart(cart);
  revalidatePath("/bag");
}

export async function setQty(productId: number, qty: number, variantId: number | null = null): Promise<void> {
  const cart = await readCart();
  const needle = { pid: productId, vid: variantId ?? null };
  if (qty <= 0) {
    await writeCart(cart.filter((c) => !sameLine(c, needle)));
  } else {
    const idx = cart.findIndex((c) => sameLine(c, needle));
    if (idx >= 0) cart[idx].q = Math.min(99, qty);
    await writeCart(cart);
  }
  revalidatePath("/bag");
}

export async function removeFromBag(productId: number, variantId: number | null = null): Promise<void> {
  const cart = await readCart();
  const needle = { pid: productId, vid: variantId ?? null };
  await writeCart(cart.filter((c) => !sameLine(c, needle)));
  revalidatePath("/bag");
}

export async function emptyBag(): Promise<void> {
  await clearCart();
  revalidatePath("/bag");
}

export async function applyDiscountCode(fd: FormData): Promise<void> {
  const raw = fd.get("code");
  if (typeof raw !== "string") return;
  const code = raw.trim().toUpperCase();
  if (!code) return;
  await writeDiscountCode(code);
  revalidatePath("/bag");
}

export async function removeDiscountCode(): Promise<void> {
  await writeDiscountCode(null);
  revalidatePath("/bag");
}
