// Typed store settings. Every key here has a default; unset DB rows fall back
// to it. Adding a key = add a default + a field in the admin form.

export interface Settings {
  // ─── Company (used on invoice PDFs) ───────────────────────────
  company_legal_name:   string;
  company_display_name: string;
  company_gstin:        string;
  company_pan:          string;
  company_address_line1: string;
  company_address_line2: string;
  company_city:         string;
  company_state:        string;
  company_state_code:   string;        // 2-digit GST state code (e.g. "27")
  company_pincode:      string;
  company_country:      string;
  company_email:        string;
  company_phone:        string;
  company_website:      string;
  company_bank_name:    string;
  company_bank_account: string;
  company_bank_ifsc:    string;

  // ─── Tax ───────────────────────────
  default_gst_rate_bps: number;        // basis points (300 = 3%)

  // ─── Shipping ───────────────────────────
  shipping_flat_paise:          number;
  free_shipping_above_paise:    number;        // 0 = disabled

  // ─── Email ───────────────────────────
  email_from: string;                   // From address for Resend

  // ─── Store ───────────────────────────
  announcement_text: string;             // the top announcement bar
}

export const SETTINGS_DEFAULTS: Settings = {
  company_legal_name:    "distract (placeholder)",
  company_display_name:  "distrac.t",
  company_gstin:         "UPDATE-ME",
  company_pan:           "UPDATE-ME",
  company_address_line1: "Address line 1",
  company_address_line2: "",
  company_city:          "Mumbai",
  company_state:         "Maharashtra",
  company_state_code:    "27",
  company_pincode:       "400001",
  company_country:       "India",
  company_email:         "orders@distractbysid.com",
  company_phone:         "+91-00000-00000",
  company_website:       "distractbysid.com",
  company_bank_name:     "",
  company_bank_account:  "",
  company_bank_ifsc:     "",

  default_gst_rate_bps:  300,

  shipping_flat_paise:          20000,
  free_shipping_above_paise:    0,

  email_from: "distrac.t <orders@distractbysid.com>",

  announcement_text: "free domestic shipping over ₹ 4,000",
};

export type SettingKey = keyof Settings;

// Group definitions used by the admin settings form.
export const SETTING_GROUPS: {
  id: string;
  title: string;
  fields: {
    key: SettingKey;
    label: string;
    type?: "text" | "number" | "paise" | "bps" | "textarea";
    hint?: string;
  }[];
}[] = [
  {
    id: "company",
    title: "Company (shown on invoices)",
    fields: [
      { key: "company_legal_name",    label: "Legal name" },
      { key: "company_display_name",  label: "Display name" },
      { key: "company_gstin",         label: "GSTIN" },
      { key: "company_pan",           label: "PAN" },
      { key: "company_address_line1", label: "Address line 1" },
      { key: "company_address_line2", label: "Address line 2" },
      { key: "company_city",          label: "City" },
      { key: "company_state",         label: "State" },
      { key: "company_state_code",    label: "State code", hint: "Two-digit GST state code (27 = Maharashtra)" },
      { key: "company_pincode",       label: "Pincode" },
      { key: "company_country",       label: "Country" },
      { key: "company_email",         label: "Email" },
      { key: "company_phone",         label: "Phone" },
      { key: "company_website",       label: "Website" },
      { key: "company_bank_name",     label: "Bank name (optional)" },
      { key: "company_bank_account",  label: "Bank account (optional)" },
      { key: "company_bank_ifsc",     label: "Bank IFSC (optional)" },
    ],
  },
  {
    id: "shipping",
    title: "Shipping & tax",
    fields: [
      { key: "shipping_flat_paise",       label: "Flat shipping (₹)", type: "paise" },
      { key: "free_shipping_above_paise", label: "Free shipping above (₹) — 0 to disable", type: "paise" },
      { key: "default_gst_rate_bps",      label: "Default GST rate (%)", type: "bps", hint: "Used when issuing a GST invoice without an override." },
    ],
  },
  {
    id: "email",
    title: "Email & storefront",
    fields: [
      { key: "email_from",       label: "Email 'From' address", hint: "Used by Resend. E.g. distract <orders@yourdomain.com>" },
      { key: "announcement_text", label: "Announcement bar text" },
    ],
  },
];
