import { NextResponse } from "next/server";
import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { checkoutLeads } from "@/lib/db/schema";
import { readCart } from "@/lib/cart/cookie";
import { resolveCart } from "@/lib/cart/resolve";

export const runtime = "nodejs";

// POST /api/checkout/lead  { email, name?, phone? }
//
// Fired from the /bag?step=details form on email blur. Upserts an open lead
// (one per email) with the current cart snapshot. If the shopper doesn't
// complete the order, the lead stays open and shows up in /admin/leads for
// manual recovery. If they do complete it, placeOrder flips the convertedOrderId.
export async function POST(req: Request): Promise<Response> {
  let body: { email?: string; name?: string; phone?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const email = (body.email ?? "").trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "valid email required" }, { status: 400 });
  }

  const db = await getDb();
  const cart = await readCart();
  const resolved = await resolveCart(db, cart, {});
  const cartItems = resolved.items
    .filter((i) => i.isAvailable)
    .map((i) => ({ pid: i.productId, name: i.name, qty: i.qty, unit: i.unitPricePaise }));

  // If an open (unconverted) lead already exists for this email, just refresh it.
  const existing = await db
    .select({ id: checkoutLeads.id })
    .from(checkoutLeads)
    .where(and(eq(checkoutLeads.email, email), isNull(checkoutLeads.convertedOrderId)))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(checkoutLeads)
      .set({
        name:              body.name ?? null,
        phone:             body.phone ?? null,
        cartItems:         JSON.stringify(cartItems),
        cartSubtotalPaise: resolved.subtotalPaise,
        lastSeenAt:        sql`(unixepoch())`,
      })
      .where(eq(checkoutLeads.id, existing[0].id));
    return NextResponse.json({ ok: true, leadId: existing[0].id, updated: true });
  }

  const inserted = await db
    .insert(checkoutLeads)
    .values({
      email,
      name:              body.name ?? null,
      phone:             body.phone ?? null,
      cartItems:         JSON.stringify(cartItems),
      cartSubtotalPaise: resolved.subtotalPaise,
    })
    .returning({ id: checkoutLeads.id });

  return NextResponse.json({ ok: true, leadId: inserted[0].id, updated: false });
}
