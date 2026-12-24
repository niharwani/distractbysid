// Abstract payment provider interface. Phase 5a ships only the 'manual'
// implementation — admin marks orders paid from the admin UI. Phase 5b layers
// in a real gateway (Razorpay/Stripe/etc) behind the same interface without
// changing checkout.ts, order creation, or admin UI.

export type ProviderName = "manual" | "razorpay" | "stripe";

export interface CreateIntentArgs {
  orderId: number;
  orderNumber: string;
  amountPaise: number;
  currency: "INR" | "USD";
  customerEmail: string;
  customerName: string;
}

export interface CreateIntentResult {
  // Reference we persist on orders.payment_ref — gateway-specific
  providerRef: string;
  // If set, checkout should redirect the user here (hosted checkout pages)
  redirectUrl?: string;
  // If set, client-side SDK invocation payload (e.g. Razorpay options)
  clientPayload?: Record<string, unknown>;
}

export interface PaymentProvider {
  name: ProviderName;
  // Called immediately after order row is inserted. Must not throw for
  // transient issues — return a provider ref even if nothing was created
  // upstream (manual adapter does this).
  createIntent(args: CreateIntentArgs): Promise<CreateIntentResult>;
}
