/// <reference types="@cloudflare/workers-types" />

// Shape of Cloudflare bindings available on `getCloudflareContext().env`.
// Keep in sync with wrangler.jsonc.
interface CloudflareEnv {
  ASSETS: Fetcher;
  DB: D1Database;
  R2: R2Bucket;

  // vars (public)
  R2_PUBLIC_URL: string;
  FIREBASE_PROJECT_ID: string;

  // secrets (set via `wrangler secret put`)
  RESEND_API_KEY?: string;
  SESSION_COOKIE_SECRET?: string;
  RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
}

// Env vars read via process.env (Node side) — client-safe NEXT_PUBLIC_* only.
declare namespace NodeJS {
  interface ProcessEnv {
    NEXT_PUBLIC_FIREBASE_API_KEY: string;
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: string;
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: string;
    NEXT_PUBLIC_FIREBASE_APP_ID: string;
    NEXT_PUBLIC_RAZORPAY_KEY_ID?: string;
    // Server-only mirrors (duplicates of the wrangler vars/secrets for local `next dev`)
    FIREBASE_PROJECT_ID?: string;
    SESSION_COOKIE_SECRET?: string;
    RESEND_API_KEY?: string;
    RAZORPAY_KEY_ID?: string;
    RAZORPAY_KEY_SECRET?: string;
  }
}
