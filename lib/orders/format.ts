import type { OrderStatus } from "../db/schema";

export const ORDER_STATUSES: OrderStatus[] = [
  "pending_payment", "paid", "processing", "shipped", "delivered", "cancelled", "refunded",
];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Pending payment",
  paid:            "Paid",
  processing:      "Processing",
  shipped:         "Shipped",
  delivered:       "Delivered",
  cancelled:       "Cancelled",
  refunded:        "Refunded",
};

export const STATUS_COLOR: Record<OrderStatus, string> = {
  pending_payment: "#f59e0b",
  paid:            "#3b82f6",
  processing:      "#f97316",
  shipped:         "#8b5cf6",
  delivered:       "#10b981",
  cancelled:       "#6b7280",
  refunded:        "#dc2626",
};

export function formatINR(paise: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(paise / 100);
}

export function formatDateTime(unix: number): string {
  return new Date(unix * 1000).toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}
