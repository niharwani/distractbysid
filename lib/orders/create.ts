import { and, eq, isNull, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { checkoutLeads, discountUsages, discounts, orderEvents, orderItems, orders, type NewOrder } from "../db/schema";
import type { ResolvedCart } from "../cart/resolve";
import { getPaymentProvider } from "../payment";
import { adjustStock } from "../inventory/adjust";

export interface ShippingAddress {
  line1: string;
  line2?: string;
  city: string;
  state?: string;
  pincode: string;
  country?: string;
}

export interface PlaceOrderArgs {
  cart: ResolvedCart;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  shipping: ShippingAddress;
}

export interface PlacedOrder {
  id: number;
  number: string;
  redirectUrl?: string;
}

// Insert an order, order_items snapshots, an initial event, and call the
// payment provider for the intent. On success, return the new order's id,
// number, and (optionally) a redirect URL from the provider.
export async function placeOrder(db: Db, args: PlaceOrderArgs): Promise<PlacedOrder> {
  const availableItems = args.cart.items.filter((i) => i.isAvailable);
  if (availableItems.length === 0) throw new Error("Cart is empty");
  if (!args.customerEmail || !args.customerName) throw new Error("Customer details are required");
  if (!args.shipping.line1 || !args.shipping.city || !args.shipping.pincode) {
    throw new Error("Shipping address is incomplete");
  }

  const subtotalPaise = args.cart.subtotalPaise;
  const shippingPaise = args.cart.shippingPaise;
  const discountPaise = args.cart.discountPaise ?? 0;
  const totalPaise    = args.cart.totalPaise;

  // 1. Insert the order with a placeholder number (set via UPDATE after we know id)
  const tempNumber = `pending-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const inserted = await db
    .insert(orders)
    .values({
      number:        tempNumber,
      status:        "pending_payment",
      customerEmail: args.customerEmail,
      customerName:  args.customerName,
      customerPhone: args.customerPhone || null,
      shipLine1:     args.shipping.line1,
      shipLine2:     args.shipping.line2 || null,
      shipCity:      args.shipping.city,
      shipState:     args.shipping.state || null,
      shipPincode:   args.shipping.pincode,
      shipCountry:   args.shipping.country || "IN",
      subtotalPaise,
      shippingPaise,
      discountPaise,
      taxPaise:      0,
      totalPaise,
    } satisfies NewOrder)
    .returning({ id: orders.id });

  const orderId = inserted[0].id;
  const orderNumber = `DT-${String(orderId).padStart(6, "0")}`;

  await db.update(orders).set({ number: orderNumber }).where(eq(orders.id, orderId));

  // 2. Insert line items as snapshots
  for (const item of availableItems) {
    await db.insert(orderItems).values({
      orderId,
      productId:        item.productId,
      variantId:        item.variantId,
      slugSnapshot:     item.slug,
      nameSnapshot:     item.name,
      kindSnapshot:     item.kind,
      categorySnapshot: item.category,
      imageSnapshot:    item.img,
      colourSnapshot:   item.colour ?? null,
      sizeSnapshot:     item.size ?? null,
      qty:              item.qty,
      unitPricePaise:   item.unitPricePaise,
      subtotalPaise:    item.subtotalPaise,
    });

    // Decrement stock + log the event (stock_events audit trail)
    await adjustStock(db, {
      productId: item.productId,
      variantId: item.variantId ?? undefined,
      delta:     -item.qty,
      kind:      "order_reserve",
      orderId,
      reason:    `Reserved for order ${orderNumber}`,
      createdBy: "customer",
    });
  }

  // 3. Snapshot applied discounts to discount_usages + bump each discount's
  //    usage_count (authoritative counter for usage_limit_total enforcement).
  for (const applied of args.cart.appliedDiscounts ?? []) {
    await db.insert(discountUsages).values({
      discountId:           applied.discountId,
      orderId,
      customerEmail:        args.customerEmail.toLowerCase(),
      discountAppliedPaise: applied.amountPaise,
      snapshotType:         applied.type,
      snapshotCode:         applied.code,
      snapshotName:         applied.name,
    });
    await db
      .update(discounts)
      .set({ usageCount: sql`${discounts.usageCount} + 1`, updatedAt: sql`(unixepoch())` })
      .where(eq(discounts.id, applied.discountId));

    await db.insert(orderEvents).values({
      orderId,
      kind:      "discount",
      message:   `Applied ${applied.code ? `${applied.code} · ` : ""}${applied.name} (−₹${(applied.amountPaise / 100).toFixed(2)}${applied.freeShipping ? " + free shipping" : ""})`,
      createdBy: "system",
    });
  }

  // 4. Timeline event
  await db.insert(orderEvents).values({
    orderId,
    kind:      "created",
    message:   "Order placed",
    createdBy: "customer",
  });

  // 4. Payment intent (abstract). If this throws we've already inserted the
  //    order + decremented stock + bumped discount counters. Roll those back
  //    before surfacing the error so a transient gateway blip doesn't leak
  //    ghost orders or starve inventory.
  const provider = getPaymentProvider();
  let intent;
  try {
    intent = await provider.createIntent({
      orderId,
      orderNumber,
      amountPaise: totalPaise,
      currency:    "INR",
      customerEmail: args.customerEmail,
      customerName:  args.customerName,
    });
  } catch (err) {
    console.error(`[placeOrder ${orderNumber}] payment intent failed:`, err);
    for (const item of availableItems) {
      try {
        await adjustStock(db, {
          productId: item.productId,
          variantId: item.variantId ?? undefined,
          delta:     item.qty,
          kind:      "order_release",
          orderId,
          reason:    `Released after payment-intent failure for ${orderNumber}`,
          createdBy: "system",
        });
      } catch (adjErr) {
        console.error(`[placeOrder ${orderNumber}] stock release failed:`, adjErr);
      }
    }
    for (const applied of args.cart.appliedDiscounts ?? []) {
      await db
        .update(discounts)
        .set({ usageCount: sql`MAX(0, ${discounts.usageCount} - 1)`, updatedAt: sql`(unixepoch())` })
        .where(eq(discounts.id, applied.discountId));
    }
    await db.delete(orderEvents).where(eq(orderEvents.orderId, orderId));
    await db.delete(orderItems).where(eq(orderItems.orderId, orderId));
    await db.delete(orders).where(eq(orders.id, orderId));
    throw err;
  }

  await db
    .update(orders)
    .set({ paymentProvider: provider.name, paymentRef: intent.providerRef, updatedAt: sql`(unixepoch())` })
    .where(eq(orders.id, orderId));

  await db.insert(orderEvents).values({
    orderId,
    kind:      "payment",
    message:   `Payment intent created via ${provider.name} (${intent.providerRef})`,
    createdBy: "system",
  });

  // 5. If there's an open checkout lead for this email, mark it converted.
  //    One-shot by email; multiple open leads for the same email all get
  //    stamped so stale rows don't linger.
  await db
    .update(checkoutLeads)
    .set({ convertedOrderId: orderId })
    .where(
      and(
        eq(checkoutLeads.email, args.customerEmail.toLowerCase()),
        isNull(checkoutLeads.convertedOrderId)
      )
    );

  return { id: orderId, number: orderNumber, redirectUrl: intent.redirectUrl };
}
