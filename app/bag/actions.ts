"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

// NEXT_REDIRECT / NEXT_NOT_FOUND errors are thrown by redirect()/notFound() and
// must bubble up; they're control flow, not real errors.
function isControlFlowError(err: unknown): boolean {
  const digest = (err as { digest?: string } | null)?.digest;
  return typeof digest === "string" && (digest.startsWith("NEXT_REDIRECT") || digest === "NEXT_NOT_FOUND");
}
import { getDb } from "@/lib/db/client";
import { readCart, readDiscountCode, clearCart } from "@/lib/cart/cookie";
import { resolveCart } from "@/lib/cart/resolve";
import { placeOrder } from "@/lib/orders/create";

function s(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export async function placeOrderAction(fd: FormData): Promise<void> {
  try {
    const db = await getDb();
    const cart = await readCart();
    const codeInput = await readDiscountCode();

    const name    = s(fd, "customer_name");
    const email   = s(fd, "customer_email");

    const resolved = await resolveCart(db, cart, { codeInput, customerEmail: email });
    const phone   = s(fd, "customer_phone");
    const line1   = s(fd, "ship_line1");
    const line2   = s(fd, "ship_line2");
    const city    = s(fd, "ship_city");
    const state   = s(fd, "ship_state");
    const pincode = s(fd, "ship_pincode");
    const country = s(fd, "ship_country") || "IN";

    const placed = await placeOrder(db, {
      cart: resolved,
      customerName:  name,
      customerEmail: email,
      customerPhone: phone,
      shipping:      { line1, line2, city, state, pincode, country },
    });

    await clearCart();
    revalidatePath("/admin/orders");

    if (placed.redirectUrl) {
      redirect(placed.redirectUrl);
    }

    redirect(`/order/${placed.number}?pay=1`);
  } catch (err) {
    if (isControlFlowError(err)) throw err;
    console.error("[placeOrderAction] failed:", err instanceof Error ? err.stack || err.message : err);
    throw err;
  }
}
