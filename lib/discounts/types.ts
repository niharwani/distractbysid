// Parsed, strongly-typed discount shape. The row's JSON blobs are decoded
// into these fields; the engine never touches raw strings.

export type DiscountType =
  | "percent"
  | "flat"
  | "free_shipping"
  | "bxgy"
  | "tiered"
  | "freebie";

export type DiscountScope = "order" | "products" | "categories" | "customers";

export interface TieredRule {
  min_paise:   number;
  percent_bps: number;
}

export interface ParsedDiscount {
  id: number;
  name: string;
  description: string | null;
  code: string | null;

  trigger: "code" | "automatic";
  type: DiscountType;

  valueBps:            number | null;
  valuePaise:          number | null;
  bxgy:                { buyQty: number; getQty: number; getDiscountBps: number } | null;
  tiers:               TieredRule[] | null;
  freebie:             { productId: number; qty: number } | null;

  scope:               DiscountScope;
  scopeProductIds:     number[];
  scopeCategoryNames:  string[];
  scopeCustomerEmails: string[];

  minCartPaise:          number;
  usageLimitTotal:       number | null;
  usageLimitPerCustomer: number | null;
  startsAt:              number | null;
  endsAt:                number | null;
  firstOrderOnly:        boolean;
  stackable:             boolean;

  status: "active" | "paused" | "archived";
  usageCount: number;
}

// Shape of a discount that passed evaluation and should be applied.
export interface AppliedDiscount {
  discountId: number;
  code:       string | null;
  name:       string;
  type:       DiscountType;
  amountPaise: number;          // the amount knocked off the cart
  freeShipping: boolean;        // if true, shipping goes to 0
  freebieItem?: {               // if set, this item should be added to the cart as a free line
    productId: number;
    qty: number;
    unitPricePaise: number;     // the item's real price (shown as the "original" for display)
    name: string;
    kind: string | null;
    category: string;
    img: string;
  };
}

// Reasons we might reject a discount — surfaced to the admin in the discount
// list and to the customer as a toast when they enter a code.
export type RejectReason =
  | "not_found"
  | "inactive"
  | "not_started"
  | "expired"
  | "usage_limit_reached"
  | "per_customer_limit_reached"
  | "min_cart_not_met"
  | "first_order_only"
  | "scope_not_matched"
  | "nothing_to_discount"
  | "not_stackable";

export interface RejectedDiscount {
  discountId?: number;
  code?: string;
  reason: RejectReason;
  message: string;
}
