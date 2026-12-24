import type { PaymentProvider } from "./types";

// Razorpay Standard Checkout adapter. Server-side: creates an order via the
// Razorpay Orders API and verifies the webhook/callback signature with
// HMAC-SHA256 over `order_id|payment_id`.
//
// Client-side: /order/[number] opens the Razorpay modal with the order_id +
// amount returned here. The modal then POSTs to /api/payment/razorpay/verify
// which calls `verifyPaymentSignature` below.
//
// SDK note: the npm `razorpay` package imports Node's `http` directly, which
// doesn't run on Workers. Use fetch + Web Crypto instead.

const RZP_API = "https://api.razorpay.com/v1";

interface RazorpayOrderResponse {
  id: string;
  entity: "order";
  amount: number;
  currency: string;
  status: "created" | "attempted" | "paid";
  receipt?: string;
}

function env() {
  // Trim defensively — pushing secrets via `wrangler secret put` through a
  // pipe can tack on a trailing newline, which would then crash btoa().
  const keyId  = process.env.RAZORPAY_KEY_ID?.trim();
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !secret) {
    throw new Error("Razorpay keys not configured (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)");
  }
  return { keyId, secret };
}

// UTF-8-safe Basic-auth encoder. Plain btoa() throws on any char outside
// Latin1 (e.g. an accidentally-pasted smart quote), which bricks checkout.
function basicAuth(user: string, pass: string): string {
  const bytes = new TextEncoder().encode(`${user}:${pass}`);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

async function createRazorpayOrder(args: {
  amountPaise: number;
  currency: "INR" | "USD";
  receipt: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrderResponse> {
  const { keyId, secret } = env();
  const res = await fetch(`${RZP_API}/orders`, {
    method: "POST",
    headers: {
      Authorization:  `Basic ${basicAuth(keyId, secret)}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount:   args.amountPaise,
      currency: args.currency,
      receipt:  args.receipt,
      notes:    args.notes,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Razorpay orders API ${res.status}: ${body}`);
  }
  return res.json() as Promise<RazorpayOrderResponse>;
}

export const razorpayProvider: PaymentProvider = {
  name: "razorpay",
  async createIntent({ amountPaise, currency, orderNumber, customerEmail, customerName }) {
    if (amountPaise < 100) {
      throw new Error("Amount must be at least 100 paise (₹1.00)");
    }

    const rzpOrder = await createRazorpayOrder({
      amountPaise,
      currency,
      // Razorpay caps receipt at 40 chars.
      receipt: orderNumber.slice(0, 40),
      notes: {
        order_number:  orderNumber,
        customer_name: customerName,
        customer_email: customerEmail,
      },
    });

    return {
      providerRef: rzpOrder.id,
      clientPayload: {
        razorpay_order_id: rzpOrder.id,
        amount:            rzpOrder.amount,
        currency:          rzpOrder.currency,
      },
    };
  },
};

// Verify the HMAC-SHA256 signature Razorpay returns on successful payment.
// Spec: expected = HMAC_SHA256(razorpay_order_id + "|" + razorpay_payment_id, KEY_SECRET).
export async function verifyPaymentSignature(args: {
  razorpayOrderId:   string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): Promise<boolean> {
  const { secret } = env();

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const payload = `${args.razorpayOrderId}|${args.razorpayPaymentId}`;
  const sigBytes = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payload)));
  const expected = Array.from(sigBytes, (b) => b.toString(16).padStart(2, "0")).join("");

  return timingSafeEqual(expected, args.razorpaySignature.toLowerCase());
}

// Constant-time string compare — avoids leaking info via early-exit timing.
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
