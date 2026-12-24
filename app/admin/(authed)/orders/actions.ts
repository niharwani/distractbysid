"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { orderEvents, orders } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth/require-admin";
import type { OrderStatus } from "@/lib/db/schema";
import { STATUS_LABEL } from "@/lib/orders/format";
import { releaseOrderStock } from "@/lib/inventory/adjust";
import { sendOrderPaidEmail, sendAdminOrderPaidNotice } from "@/lib/email/order-confirmation";
import { sendOrderShippedEmail } from "@/lib/email/order-shipped";

function s(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

async function logEvent(orderId: number, kind: string, message: string, by: string) {
  const db = await getDb();
  await db.insert(orderEvents).values({ orderId, kind, message, createdBy: by });
}

export async function changeOrderStatus(orderId: number, newStatus: OrderStatus): Promise<void> {
  const session = await requireAdmin();
  const db = await getDb();

  // Guard: if we're moving INTO cancelled/refunded, release stock. If we're
  // moving OUT of cancelled/refunded back into an active state, re-reserve.
  const [prev] = await db.select({ status: orders.status }).from(orders).where(eq(orders.id, orderId));
  if (!prev) throw new Error("order not found");

  const patch: Record<string, unknown> = { status: newStatus, updatedAt: sql`(unixepoch())` };
  if (newStatus === "paid")      patch.paidAt      = sql`(unixepoch())`;
  if (newStatus === "shipped")   patch.shippedAt   = sql`(unixepoch())`;
  if (newStatus === "delivered") patch.deliveredAt = sql`(unixepoch())`;

  await db.update(orders).set(patch).where(eq(orders.id, orderId));
  await logEvent(orderId, "status_change", `Status → ${STATUS_LABEL[newStatus]}`, session.email);

  // First transition into paid — send confirmation. Internal dedup prevents
  // re-sends on subsequent paid-paid toggles.
  const wasPaidBefore = prev.status === "paid" || prev.status === "processing" || prev.status === "shipped" || prev.status === "delivered";
  if (newStatus === "paid" && !wasPaidBefore) {
    await sendOrderPaidEmail(db, orderId);
    await sendAdminOrderPaidNotice(db, orderId);
  }

  const wasReleased = prev.status === "cancelled" || prev.status === "refunded";
  const isReleased  = newStatus === "cancelled"  || newStatus === "refunded";
  if (!wasReleased && isReleased) {
    await releaseOrderStock(db, orderId, session.email);
    await logEvent(orderId, "inventory", "Stock released back to catalogue", session.email);
  } else if (wasReleased && !isReleased) {
    // Moving out of a released state means we need to re-decrement stock —
    // but this is rare (admin reopens a cancelled order). Warn on timeline;
    // admin can manually adjust from /admin/inventory if needed.
    await logEvent(orderId, "inventory", "⚠ Order reopened — stock NOT auto-re-decremented. Adjust manually if needed.", session.email);
  }

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function markOrderPaid(orderId: number, fd: FormData): Promise<void> {
  const session = await requireAdmin();
  const db = await getDb();

  const ref = s(fd, "payment_ref");
  await db
    .update(orders)
    .set({
      status:      "paid",
      paymentRef:  ref || sql`${orders.paymentRef}`,
      paidAt:      sql`(unixepoch())`,
      updatedAt:   sql`(unixepoch())`,
    })
    .where(eq(orders.id, orderId));
  await logEvent(orderId, "payment", `Marked paid manually${ref ? ` (ref: ${ref})` : ""}`, session.email);
  await sendOrderPaidEmail(db, orderId);
  await sendAdminOrderPaidNotice(db, orderId);

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function setShippingDetails(orderId: number, fd: FormData): Promise<void> {
  const session = await requireAdmin();
  const db = await getDb();

  const awb       = s(fd, "awb");
  const courier   = s(fd, "courier");
  const url       = s(fd, "tracking_url");
  const sendEmail = fd.get("send_email") === "1";
  const cleared   = !awb && !courier && !url;

  await db
    .update(orders)
    .set({
      trackingNumber:   awb     || null,
      trackingCourier:  courier || null,
      trackingUrl:      url     || null,
      status:           cleared ? sql`${orders.status}` : "shipped",
      shippedAt:        cleared ? sql`${orders.shippedAt}` : sql`(unixepoch())`,
      updatedAt:        sql`(unixepoch())`,
    })
    .where(eq(orders.id, orderId));

  if (cleared) {
    await logEvent(orderId, "note", "Shipping details cleared", session.email);
  } else {
    const parts = [
      courier ? `Courier: ${courier}` : "",
      awb     ? `AWB: ${awb}`         : "",
      url     ? `Link: ${url}`        : "",
    ].filter(Boolean).join(" · ");
    await logEvent(orderId, "shipped", `Shipping set — ${parts}`, session.email);
  }

  if (sendEmail && !cleared) {
    await sendOrderShippedEmail(db, orderId);
  }

  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/orders");
}

export async function resendShippingEmail(orderId: number): Promise<void> {
  await requireAdmin();
  const db = await getDb();
  await sendOrderShippedEmail(db, orderId);
  revalidatePath(`/admin/orders/${orderId}`);
}

// Retry both confirmation emails for a given order. Uses the senders' built-in
// idempotency: if a prior "sent" event exists it's a no-op; if the prior event
// was "FAILED" (older deploy, wrong key, etc) the send runs again.
export async function resendOrderEmails(orderId: number): Promise<void> {
  await requireAdmin();
  const db = await getDb();
  await sendOrderPaidEmail(db, orderId);
  await sendAdminOrderPaidNotice(db, orderId);
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function addOrderNote(orderId: number, fd: FormData): Promise<void> {
  const session = await requireAdmin();
  const note = s(fd, "note");
  if (!note) return;
  await logEvent(orderId, "note", note, session.email);
  revalidatePath(`/admin/orders/${orderId}`);
}
