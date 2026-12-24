// Shape of invoice-time snapshots. Everything the PDF needs lives in these
// two blobs so the PDF regenerates deterministically from the invoice row.

export interface InvoiceShipAddressSnapshot {
  name:    string;
  line1:   string;
  line2?:  string;
  city:    string;
  state?:  string;
  pincode: string;
  country: string;
  phone?:  string;
}

export interface InvoiceItemSnapshot {
  name:              string;
  kind?:             string | null;
  category?:         string | null;
  qty:               number;
  unit_price_paise:  number;
  subtotal_paise:    number;
  hsn_code?:         string;        // phase 11 — per-item HSN
}

export interface InvoiceTotalsView {
  subtotalPaise:  number;
  shippingPaise:  number;
  discountPaise:  number;
  cgstPaise:      number;
  sgstPaise:      number;
  igstPaise:      number;
  totalPaise:     number;
  gstRateBps:     number;
  isInterstate:   boolean;
  currency:       string;
}
