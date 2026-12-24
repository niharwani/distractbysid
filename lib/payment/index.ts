import type { PaymentProvider } from "./types";
import { manualProvider } from "./manual";
import { razorpayProvider } from "./razorpay";

// Single source of truth for the active payment provider.
// Razorpay takes over automatically once RAZORPAY_KEY_SECRET is set;
// otherwise the manual (admin-confirms) adapter stays wired.
export function getPaymentProvider(): PaymentProvider {
  if (process.env.RAZORPAY_KEY_SECRET && process.env.RAZORPAY_KEY_ID) {
    return razorpayProvider;
  }
  return manualProvider;
}

export * from "./types";
