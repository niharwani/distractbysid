import { eq, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { orderItems, productVariants, products, stockEvents, type StockEventKind } from "../db/schema";

export interface AdjustStockArgs {
  productId: number;
  variantId?: number;      // not used yet — products carry the authoritative stock
  delta:     number;        // +/- change to apply
  kind:      StockEventKind;
  orderId?:  number;
  reason?:   string;
  createdBy?: string;
}

export interface SetStockArgs extends Omit<AdjustStockArgs, "delta"> {
  newStock: number;
}

// Atomic (ish) stock adjustment. We don't get real transactions on D1, but the
// write + read-back happens in one SQL statement via RETURNING. Nothing in
// admin runs concurrently per-product, so this is safe enough.
//
// With a variantId: writes `product_variants.stock` instead of products.stock.
// Without: writes `products.stock` (legacy no-variant path).
export async function adjustStock(db: Db, args: AdjustStockArgs): Promise<number> {
  if (args.delta === 0) {
    if (args.variantId) {
      const [current] = await db.select({ stock: productVariants.stock }).from(productVariants).where(eq(productVariants.id, args.variantId));
      return current?.stock ?? 0;
    }
    const [current] = await db.select({ stock: products.stock }).from(products).where(eq(products.id, args.productId));
    return current?.stock ?? 0;
  }

  let stockAfter: number;

  if (args.variantId) {
    const [updated] = await db
      .update(productVariants)
      .set({ stock: sql`MAX(0, ${productVariants.stock} + ${args.delta})` })
      .where(eq(productVariants.id, args.variantId))
      .returning({ stock: productVariants.stock });
    if (!updated) throw new Error(`variant ${args.variantId} not found`);
    stockAfter = updated.stock;
    // Touch the parent product's updatedAt so admin lists refresh timestamps.
    await db.update(products).set({ updatedAt: sql`(unixepoch())` }).where(eq(products.id, args.productId));
  } else {
    const [updated] = await db
      .update(products)
      .set({ stock: sql`MAX(0, ${products.stock} + ${args.delta})`, updatedAt: sql`(unixepoch())` })
      .where(eq(products.id, args.productId))
      .returning({ stock: products.stock });
    if (!updated) throw new Error(`product ${args.productId} not found`);
    stockAfter = updated.stock;
  }

  await db.insert(stockEvents).values({
    productId:  args.productId,
    variantId:  args.variantId,
    kind:       args.kind,
    change:     args.delta,
    stockAfter,
    orderId:    args.orderId,
    reason:     args.reason,
    createdBy:  args.createdBy,
  });

  return stockAfter;
}

// Absolute set — used by admin manual edits and bulk upload where the admin
// types a specific value. Computes delta from current, then delegates to
// adjustStock so the audit log stays consistent.
export async function setStock(db: Db, args: SetStockArgs): Promise<number> {
  const [current] = await db.select({ stock: products.stock }).from(products).where(eq(products.id, args.productId));
  if (!current) throw new Error(`product ${args.productId} not found`);
  const delta = args.newStock - current.stock;
  if (delta === 0) return current.stock;
  return adjustStock(db, { ...args, delta });
}

// Convenience: release every line item in an order back to stock (used when
// an order is cancelled or refunded).
export async function releaseOrderStock(db: Db, orderId: number, by: string): Promise<void> {
  const items = await db
    .select({ productId: orderItems.productId, variantId: orderItems.variantId, qty: orderItems.qty, name: orderItems.nameSnapshot })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));

  for (const item of items) {
    if (item.productId == null) continue;  // product since deleted — can't restore
    await adjustStock(db, {
      productId: item.productId,
      variantId: item.variantId ?? undefined,
      delta:     item.qty,
      kind:      "order_release",
      orderId,
      reason:    `Released from order #${orderId}`,
      createdBy: by,
    });
  }
}
