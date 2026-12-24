import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { orders, orderEvents } from "@/lib/db/schema";
import { verifyPaymentSignature } from "@/lib/payment/razorpay";
import { sendOrderPaidEmail, sendAdminOrderPaidNotice } from "@/lib/email/order-confirmation";

export const runtime = "nodejs";

interface VerifyBody {
  razorpay_order_id?:   string;
  razorpay_payment_id?: string;
  razorpay_signature?:  string;
  order_number?:        string;
}

// POST /api/payment/razorpay/verify
//   { razorpay_order_id, razorpay_payment_id, razorpay_signature, order_number }
// Checks the HMAC-SHA256 signature, then flips the matching order from
// pending_payment → paid. Safe to call multiple times (idempotent on `paid`).
export async function POST(req: Request): Promise<Response> {
  let body: VerifyBody;
  try {
    body = (await req.json()) as VerifyBody;
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, order_number } = body;
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !order_number) {
    return NextResponse.json({ error: "missing fields" }, { status: 400 });
  }

  // Look up our order by human-readable number + the Razorpay order id we
  // stored on it. Both must match — prevents a leaked signature + order_number
  // combo from being used to confirm a different order.
  const db = await getDb();
  const order = await db.query.orders.findFirst({ where: eq(orders.number, order_number) });
  if (!order) {
    return NextResponse.json({ error: "order not found" }, { status: 404 });
  }
  if (order.paymentRef !== razorpay_order_id) {
    return NextResponse.json({ error: "razorpay_order_id mismatch" }, { status: 400 });
  }

  // Already paid? Treat as success — the client may retry the verify call.
  if (order.status === "paid" || order.status === "processing" || order.status === "shipped" || order.status === "delivered") {
    return NextResponse.json({ ok: true, alreadyPaid: true });
  }

  let valid: boolean;
  try {
    valid = await verifyPaymentSignature({
      razorpayOrderId:   razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });
  } catch (err) {
    console.error("[razorpay/verify] signature compute failed:", err);
    return NextResponse.json({ error: "signature verification failed" }, { status: 500 });
  }

  if (!valid) {
    await db.insert(orderEvents).values({
      orderId:   order.id,
      kind:      "payment",
      message:   `Razorpay signature mismatch (payment_id=${razorpay_payment_id})`,
      createdBy: "system",
    });
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }

  await db
    .update(orders)
    .set({
      status:      "paid",
      paymentRef:  razorpay_payment_id,
      paidAt:      sql`(unixepoch())`,
      updatedAt:   sql`(unixepoch())`,
    })
    .where(eq(orders.id, order.id));

  await db.insert(orderEvents).values({
    orderId:   order.id,
    kind:      "payment",
    message:   `Payment captured via Razorpay (payment_id=${razorpay_payment_id}, order_id=${razorpay_order_id})`,
    createdBy: "system",
  });

  // Fire-and-track confirmation emails (customer + admin). Failures are
  // logged to the order timeline inside each helper; they don't flip the
  // HTTP response.
  const origin = new URL(req.url).origin;
  await sendOrderPaidEmail(db, order.id);
  await sendAdminOrderPaidNotice(db, order.id, origin);

  return NextResponse.json({ ok: true });
}
