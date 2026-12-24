import { cookies } from "next/headers";

// Cart lives in a single cookie as a tiny JSON array. Nothing security-sensitive
// goes into this cookie — prices, availability, and totals are always resolved
// server-side against the current D1 state at render/checkout time. The cookie
// is just "which products did the browser pick".

export const CART_COOKIE = "dt_cart";
export const DISCOUNT_COOKIE = "dt_discount";
const CART_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export interface CartCookieItem {
  pid: number;              // product id
  q: number;                // quantity
  vid?: number | null;      // optional variant id
}

export type CartCookie = CartCookieItem[];

export async function readCart(): Promise<CartCookie> {
  const store = await cookies();
  const raw = store.get(CART_COOKIE)?.value;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is CartCookieItem =>
        typeof x === "object" && x !== null &&
        typeof (x as { pid?: unknown }).pid === "number" &&
        typeof (x as { q?: unknown }).q === "number"
      )
      .map((x) => ({
        pid: x.pid,
        q:   Math.max(1, Math.min(99, x.q)),
        vid: typeof x.vid === "number" ? x.vid : null,
      }));
  } catch {
    return [];
  }
}

export async function writeCart(cart: CartCookie): Promise<void> {
  const store = await cookies();
  store.set({
    name:     CART_COOKIE,
    value:    JSON.stringify(cart),
    httpOnly: false,  // storefront client reads it to show a toast etc
    path:     "/",
    maxAge:   CART_COOKIE_MAX_AGE,
    sameSite: "lax",
  });
}

export async function clearCart(): Promise<void> {
  const store = await cookies();
  store.set({ name: CART_COOKIE,     value: "", path: "/", maxAge: 0 });
  store.set({ name: DISCOUNT_COOKIE, value: "", path: "/", maxAge: 0 });
}

export async function readDiscountCode(): Promise<string | null> {
  const store = await cookies();
  const raw = store.get(DISCOUNT_COOKIE)?.value;
  return raw ? raw.trim().toUpperCase() : null;
}

export async function writeDiscountCode(code: string | null): Promise<void> {
  const store = await cookies();
  if (!code) {
    store.set({ name: DISCOUNT_COOKIE, value: "", path: "/", maxAge: 0 });
    return;
  }
  store.set({
    name:     DISCOUNT_COOKIE,
    value:    code.trim().toUpperCase(),
    httpOnly: false,
    path:     "/",
    maxAge:   CART_COOKIE_MAX_AGE,
    sameSite: "lax",
  });
}
