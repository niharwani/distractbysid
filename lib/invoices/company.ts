// Company info shown on the generated GST invoice PDF. Edit here and redeploy.
// Phase 11 will move this into a `store_settings` table so admins can edit
// via /admin/settings without a redeploy. Keep this file as the fallback.

export interface Company {
  legal_name:    string;
  display_name:  string;
  address_lines: string[];      // rendered line-by-line on the PDF
  city:          string;
  state:         string;
  state_code:    string;        // Two-digit GST state code (e.g. "27" = Maharashtra)
  pincode:       string;
  country:       string;

  gstin:         string;        // GST Identification Number
  pan:           string;
  cin?:          string;        // Company Identification Number (if registered)

  email:         string;
  phone:         string;
  website:       string;

  bank_name?:    string;
  bank_account?: string;
  bank_ifsc?:    string;

  logo_url?:     string;        // Shown top-left on the PDF
}

// TODO(nihar): update these before the first real invoice ships.
export const COMPANY: Company = {
  legal_name:    "distract (placeholder)",
  display_name:  "distrac.t",
  address_lines: ["Address line 1", "Address line 2"],
  city:          "Mumbai",
  state:         "Maharashtra",
  state_code:    "27",
  pincode:       "400001",
  country:       "India",

  gstin:         "UPDATE-ME",
  pan:           "UPDATE-ME",

  email:         "hello@distract.co",
  phone:         "+91-00000-00000",
  website:       "distract.co",
};

// Default GST rate used when admin issues an invoice without overriding it.
// Basis points: 300 = 3% (common for silver/costume jewellery), 500 = 5%, 1200 = 12%, 1800 = 18%.
export const DEFAULT_GST_RATE_BPS = 300;
