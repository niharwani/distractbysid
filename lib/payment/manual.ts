import type { PaymentProvider } from "./types";

// Manual payment provider — no gateway involved. Order lands in
// 'pending_payment' and admin marks it paid from /admin/orders/[id].
// Used until Phase 5b when a real gateway gets wired in.
export const manualProvider: PaymentProvider = {
  name: "manual",
  async createIntent({ orderNumber }) {
    return {
      providerRef: `MANUAL:${orderNumber}`,
      // No redirect — checkout flow routes to /order/[number] directly.
    };
  },
};
