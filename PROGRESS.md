# distrac.t — Ecommerce + Admin Build Progress

Living tracker. Check boxes as work ships. Update **Status**, **Last touched**, and the **Notes** section as we learn things.

- **Status:** Phase 5c — ✅ Resend wired. Order confirmation emails fire on every "paid" transition; abandoned-cart capture + admin-triggered recovery emails live. **All 13 scoped modules plus all three external integrations now shipped.**
- **Last touched:** 2026-11-30

---

## Open questions (resolve before Phase 0)

- [x] Confirm Tiptap as the invisible engine behind our custom-built blog editor — confirmed 2026-11-28

---

## Stack (locked)

- Next.js 16 App Router, one app, `/admin` route group
- D1 (database) + R2 (media + PDFs) via Cloudflare bindings
- Firebase Auth (ID token verified in Route Handlers via Google public keys)
- Resend (or Cloudflare Email Routing) for transactional mail
- `@cf-wasm/photon` for image → WebP conversion in bulk-upload ETL (sharp doesn't run on Workers — wasm port is used instead)
- Cloudflare Queues for long-running bulk imports
- `exceljs` + `csv-parse` for bulk-upload parsing (swapped away from `xlsx` — SheetJS has open advisories)
- `drizzle-orm` + `drizzle-kit` for schema + typed D1 queries

---

## Scope — 12 modules (locked)

1. Dashboard with KPIs + charts
2. Products + media manager
3. Bulk products upload (XLSX/CSV with image-URL column → ETL → WebP → R2)
4. Orders + order detail
5. Invoices — auto GST (domestic) + manual PDF upload (international, auto-emails customer)
6. Advanced discounting — all types/scopes/rules
7. Inventory (stock tracking, low-stock, reserved vs available)
8. Checkout leads (abandoned cart capture + recovery email)
9. Users (Firebase-backed admin accounts + roles)
10. Settings (store, shipping, tax, payment keys, email sender)
11. Home-page CMS (orderable content blocks)
12. Blog — admin editor + public `/blog` and `/blog/[slug]`

---

## Phase 0 — Foundations ✅

- [x] D1 binding in [wrangler.jsonc](wrangler.jsonc) (`DB`) — placeholder ID, user to run `wrangler d1 create distract-db`
- [x] R2 binding in [wrangler.jsonc](wrangler.jsonc) (`R2`) — user to run `wrangler r2 bucket create distract-media`
- [x] Cloudflare Queue binding (`BULK_IMPORT_QUEUE`) — user to run `wrangler queues create distract-bulk-imports` + `*-dlq`
- [x] [env.d.ts](env.d.ts) with `CloudflareEnv` types
- [x] [.env.local.example](.env.local.example) with Firebase + Cloudflare placeholders
- [x] [migrations/](migrations/) folder + [drizzle.config.ts](drizzle.config.ts) + [lib/db/client.ts](lib/db/client.ts)
- [x] Firebase client SDK + server JWKS verify via `jose` — [lib/auth/firebase-client.ts](lib/auth/firebase-client.ts), [lib/auth/firebase-verify.ts](lib/auth/firebase-verify.ts)
- [x] Session cookie util (HMAC-signed JWT, 7-day) — [lib/auth/session.ts](lib/auth/session.ts)
- [x] `/api/admin/session` route (POST mint, DELETE clear) — [app/api/admin/session/route.ts](app/api/admin/session/route.ts)
- [x] `/admin` route group — [app/admin/layout.tsx](app/admin/layout.tsx), [app/admin/page.tsx](app/admin/page.tsx)
- [x] `/admin/login` with Firebase sign-in form — [app/admin/login/page.tsx](app/admin/login/page.tsx)
- [x] [proxy.ts](proxy.ts) auth gate (Next.js 16 — middleware was renamed to proxy)
- [x] Admin design tokens — [app/admin/admin.css](app/admin/admin.css)
- [x] `next build` passes — admin routes compile cleanly

### Provisioning status

1. ✅ **D1 database** — `distract-db` created 2026-11-28, ID wired in [wrangler.jsonc](wrangler.jsonc)
2. ⏳ **R2 bucket** — user to run `wrangler r2 bucket create distract-media`, enable public access, update `R2_PUBLIC_URL`, uncomment the R2 binding in [wrangler.jsonc](wrangler.jsonc) and `env.d.ts`
3. ✅ **Queues** — `distract-bulk-imports` + `distract-bulk-imports-dlq` created 2026-11-28
4. ✅ **Firebase** — project `distractwebsite`, web config wired into [.env.local](.env.local), `FIREBASE_PROJECT_ID` set in [wrangler.jsonc](wrangler.jsonc). User still needs to: enable Email/Password sign-in method + add first admin user.
5. ✅ **Session secret** — generated locally, mirrored to Worker via `wrangler secret put SESSION_COOKIE_SECRET` 2026-11-28
6. ✅ **First admin** — `designwithnihar@gmail.com` created 2026-11-28 (uid `cm13uGKdCZeAh74QxDxmhBuORli2`)

Phase 1 can start once R2 + Firebase land.

## Phase 1 — Products + media (D1 first slice) ✅

- [x] Migration [0001_core.sql](migrations/0001_core.sql): `products`, `product_media`, `product_variants`, `collections`, `collection_products`, `media_assets`, `admin_users` — applied to **remote D1**
- [x] Drizzle schema [lib/db/schema.ts](lib/db/schema.ts) + db client [lib/db/client.ts](lib/db/client.ts)
- [x] Seed [db/seed.sql](db/seed.sql) — 16 products + 5 media_assets (static paths) + product_media associations — applied to remote
- [x] Server-side query helpers [lib/db/queries/products.ts](lib/db/queries/products.ts)
- [x] Admin session guard [lib/auth/require-admin.ts](lib/auth/require-admin.ts)
- [x] Media URL resolver [lib/media/url.ts](lib/media/url.ts) — handles static paths, external URLs, R2 (when live)
- [x] Server Actions for all CRUD — [app/admin/(authed)/products/actions.ts](app/admin/(authed)/products/actions.ts): `createProduct`, `updateProduct`, `deleteProduct`, `duplicateProduct`, `attachMediaByUrl`, `detachMedia`, `setPrimaryMedia`
- [x] Products list page — search + category/status filter + pagination
- [x] Products new + edit pages — full form (basics, pricing, visibility, SEO)
- [x] Media gallery — per-product image list, attach-by-URL (R2 upload deferred to Phase 4 ETL)
- [x] npm scripts: `db:migrate`, `db:seed` (both target remote)
- [x] Deployed

### Deferred to later phase
- `/api/admin/media/upload` (presigned R2 PUT) — Phase 4 when R2 bucket lands
- Variants editor UI — not needed until a product actually uses variants
- Media reorder (drag-drop) — current UI shows them in `sort` order; add drag-drop with upload UI in Phase 4

### Decisions made in Phase 1
- **Server Actions, not REST API** — simpler, type-safe end-to-end, no API surface to secure separately. If external integrations need REST later, we add it.
- **URL-based media attach** — unblocks product-image workflow without R2. When R2 lands we add drag-drop upload alongside; the existing records keep working.
- **Price stored as paise (INTEGER)** — form accepts rupees, converts on submit. Never floats.
- **Remote-only D1** — per user direction, skipping local D1. `next dev` won't have D1 bindings; all testing goes through `cf:deploy` for now.

## Phase 2 — Storefront migration ✅

- [x] Delete `lib/products.ts` sample data
- [x] Storefront query helpers [lib/db/queries/storefront.ts](lib/db/queries/storefront.ts) — `StoreProduct` display type, `listStoreProducts`, `listFreshPicks`, `getStoreProduct`, `listRelated`
- [x] [components/product-card.tsx](components/product-card.tsx) updated to the new shape
- [x] [app/shop/page.tsx](app/shop/page.tsx) — Server Component fetches from D1, hands off to client grid for in-browser filter/sort
- [x] [app/product/[slug]/page.tsx](app/product/[slug]/page.tsx) — Server Component + client stage (gallery, add-to-bag), related products in-category
- [x] [app/page.tsx](app/page.tsx) home — "just in" grid reads from D1 via `listFreshPicks(4)`
- [x] All three routes marked `export const dynamic = "force-dynamic"` — D1 isn't available at build time
- [x] All product server actions now revalidate `/`, `/shop`, `/product/[slug]` so admin edits appear immediately on the storefront
- [x] Deployed

### Deferred
- `/outfits` — still uses hardcoded `LOOKS` array. Outfits are a curated collection, not a category. Migrates in Phase 3 via `collections` + home-page CMS (fits better there than here).

## Phase 3 — Home-page CMS ✅

- [x] Migration [0002_home_blocks.sql](migrations/0002_home_blocks.sql) applied to remote D1
- [x] Drizzle schema for `home_blocks` + `HomeBlock` types
- [x] Block kinds + typed content + defaults [lib/home-blocks/](lib/home-blocks/) — hero, category_grid, freshly_picked, outfits_teaser, tenets
- [x] Per-kind render components [components/home-blocks/](components/home-blocks/)
- [x] Seed [db/seed-home-blocks.sql](db/seed-home-blocks.sql) — one row per kind, in design order, applied to remote
- [x] [app/page.tsx](app/page.tsx) reads blocks from D1 and dispatches to the right renderer per kind
- [x] Admin [/admin/home](app/admin/(authed)/home/page.tsx) list — enabled toggle, up/down reorder, edit link, summary line per block
- [x] Per-block editors [app/admin/(authed)/home/_editors/](app/admin/(authed)/home/_editors/) — text fields + image URL fields + hex color pickers
- [x] Server actions: `saveBlock`, `toggleBlock`, `moveBlock`, `resetBlock`
- [x] All home actions revalidate `/` + `/admin/home` so edits appear live
- [x] Deployed

### Decisions in Phase 3
- **Fixed set of block kinds**, not fully free-form. Admin can toggle/reorder/edit, but adding new section types is a code change. Reason: prevents design drift; the brand aesthetic is tightly curated.
- **Up/down reorder, not drag-and-drop.** Simpler (no JS library), server-side, works without hydration. Can upgrade to DnD later if admins ask.
- **Images stored as URLs in JSON content**, not FK to `media_assets`. Reason: simpler UX (paste a URL), works today with both static paths and external URLs. Upgrade to media-library picker once R2 upload lands in Phase 4.
- **`content` is JSON TEXT, not a typed column**. SQLite JSON functions handle parsing when needed; drizzle type safety at the TS layer via the discriminated union in [lib/home-blocks/types.ts](lib/home-blocks/types.ts).

### Not in this phase
- `/outfits` page still uses hardcoded `LOOKS` data. Moved to Phase 3b (future) via `collections` once the home CMS pattern is settled.

## Phase 4a — Bulk upload (no R2) ✅

- [x] Migration [0003_bulk_imports.sql](migrations/0003_bulk_imports.sql) applied to remote D1
- [x] Drizzle schema for `bulk_imports` (staging table)
- [x] [lib/bulk/parse.ts](lib/bulk/parse.ts) — XLSX (exceljs) + CSV (csv-parse) with header aliasing (price_inr, product_name, handle, media, image_urls, etc.)
- [x] [lib/bulk/validate.ts](lib/bulk/validate.ts) — per-row: slug uniqueness, category whitelist, status whitelist, price parsing, within-sheet duplicate check, image URL format
- [x] [lib/bulk/commit.ts](lib/bulk/commit.ts) — writes products + attaches media; slug collision = update, new slug = insert; idempotent on media (UNIQUE on storage_key)
- [x] Admin [/admin/bulk-upload](app/admin/(authed)/bulk-upload/page.tsx) — upload form, past imports list with status + counts
- [x] Admin [/admin/bulk-upload/[id]](app/admin/(authed)/bulk-upload/[id]/page.tsx) — preview table (action pill, per-row errors), Commit / Cancel / Delete
- [x] [/admin/bulk-upload/template](app/admin/(authed)/bulk-upload/template/route.ts) — downloads a sample XLSX
- [x] [/admin/products/export](app/admin/(authed)/products/export/route.ts) — downloads full catalogue as XLSX in the same column shape
- [x] Bulk edit on products list — checkboxes, select-all, status/category change, delete-many (with confirm)
- [x] Deployed

## Phase 4b — R2 ETL ✅

- [x] R2 bucket `distract-media` created 2026-11-30, public dev URL enabled (`https://pub-07348886ef494a61a47e5123b15b5892.r2.dev`), binding + `R2_PUBLIC_URL` var wired in [wrangler.jsonc](wrangler.jsonc) and [env.d.ts](env.d.ts)
- [x] [lib/media/webp.ts](lib/media/webp.ts) — `convertToWebp`, `fetchAndConvertToWebp`, `putWebpToR2`, `deleteFromR2`, `newR2Key`, `isR2Key`. Photon resolves to the `workerd` conditional export.
- [x] [/api/admin/media/upload](app/api/admin/media/upload/route.ts) — multipart POST → admin guard → Photon decode → WebP encode (max 1800px) → R2 PUT → returns `{ key, url, width, height, bytes }`. Accepts JPEG/PNG/WebP/AVIF/GIF up to 15 MB.
- [x] Migration [0010_bulk_commit_progress.sql](migrations/0010_bulk_commit_progress.sql) — `bulk_imports.committed_offset` for chunked commit progress
- [x] [commitValidatedRows](lib/bulk/commit.ts) learns `{etlImages: true}` — fetches each http(s) URL, converts to WebP, uploads to R2, stores R2 key (not the URL). In-commit URL cache dedups repeated URLs across rows.
- [x] [commitBulkImportChunk](app/admin/(authed)/bulk-upload/actions.ts) — processes next N rows from `committed_offset`, bumps offset, returns `{done, counts, lastChunkErrors, status}`
- [x] [ChunkedCommitRunner](app/admin/(authed)/bulk-upload/_components/chunked-commit.tsx) — client polls the chunk action in a loop with a progress bar + live counts. Resumable (persists via `committed_offset`).
- [x] Upload row cap raised to 5000 (from 500). Imports > 50 rows auto-switch to chunked UI.
- [x] One-time URL → R2 migrator — [lib/media/migrate.ts](lib/media/migrate.ts) scans `media_assets WHERE storage_key LIKE 'http%'` and rewrites to R2 keys. Admin UI at [/admin/media-migration](app/admin/(authed)/media-migration/page.tsx) (super-admin only), batched (25 default) so it stays under Worker CPU limits.
- [x] Drag-drop upload UI:
  - **Product gallery** — [media-gallery.tsx](app/admin/(authed)/products/_components/media-gallery.tsx) rewritten as a client component with drop zone + file picker; `attachUploadedMedia` server action attaches the resulting R2 key to the product.
  - **Home CMS** — hero + category-grid image fields now use the shared [ImageUploadInput](app/admin/(authed)/_components/image-upload-input.tsx) (text input + "Upload" button + preview thumb).
  - **Blog** — Tiptap toolbar gets a new "Upload" button (direct file picker) alongside the existing "URL image" prompt. Blog cover image also uses `ImageUploadInput`.
- [x] Deployed (version `ed2e1e28-eb60-485b-900b-20d151b90074`)

### Decisions in Phase 4b
- **Cloudflare Queues bindings removed, not deferred.** OpenNext on Cloudflare bundles a single Worker entry without a `queue()` export, so a native consumer would need a sibling Worker deployment (more infra to operate). Chunked HTTP commit from the admin client gets the same resilience — visible progress, resumable via `committed_offset`, no second deploy target. Re-enable queues if row counts ever outgrow this approach.
- **Photon over sharp.** `@cf-wasm/photon` is the wasm port of Photon; `sharp` ships a native binary that Workers can't execute. Import the top-level package — conditional exports pick `workerd` on CF, `node` locally.
- **WebP at 1800px max width.** Scales larger source photos down proportionally before encoding; smaller images pass through at native dimensions. Keeps bandwidth down without hurting product photography.
- **In-commit URL cache.** Chunked bulk commits reusing the same image URL across rows re-use the first ETL'd R2 key — saves re-fetching the same source for ~50-chunk slices.
- **Sync vs chunked split at 50 rows.** Tiny imports still get the one-shot "Commit X rows" button. Anything larger auto-switches to the chunked UI with a visible progress bar.
- **R2 keys namespaced by use case.** `products/YYYY/MM/<uuid>.webp`, `blog/…`, `home/…`, `bulk/…`, `misc/…` — object listings stay human-browseable in the R2 dashboard.
- **Super-admin only for the migrator.** It's a destructive-in-spirit (rewrites storage_keys) and bandwidth-heavy (re-hits every external URL) operation; shouldn't be a general admin button. Hidden from editors/admins in the sidebar.

## Phase 5a — Cart, checkout, orders (manual payment) ✅

- [x] Migration [0004_orders.sql](migrations/0004_orders.sql) applied to remote D1 — `orders`, `order_items` (snapshots), `order_events`, `checkout_leads`
- [x] Drizzle schema + relations for all four
- [x] [lib/cart/cookie.ts](lib/cart/cookie.ts) — single `dt_cart` cookie, JSON array of `{pid, q}`, max 30 days
- [x] [lib/cart/resolve.ts](lib/cart/resolve.ts) — server-side price/availability resolution; cookie never trusted for pricing
- [x] [lib/cart/actions.ts](lib/cart/actions.ts) — `addToBag`, `setQty`, `removeFromBag`, `emptyBag`
- [x] [lib/payment/*](lib/payment/) — provider interface + `manual` adapter; `getPaymentProvider()` single entry point
- [x] [lib/orders/create.ts](lib/orders/create.ts) — `placeOrder`: insert order → rename to `DT-NNNNNN` → snapshot items → decrement stock → call provider.createIntent
- [x] [lib/orders/queries.ts](lib/orders/queries.ts) — paginated list + detail + by-number
- [x] [lib/orders/format.ts](lib/orders/format.ts) — status labels, status colors, INR formatting
- [x] Product page ADD TO BAG now calls real `addToBag` action
- [x] [SiteHeader](components/site-header.tsx) reads real cart count server-side via cookie
- [x] [/bag](app/bag/page.tsx) — Server Component, step 1 (bag items) and step 2 (`?step=details`, address form); items resolved server-side with availability
- [x] [/order/[number]](app/order/[number]/page.tsx) — confirmation page (preserves original design)
- [x] Admin [/admin/orders](app/admin/(authed)/orders/page.tsx) — list with search + status filter + pagination
- [x] Admin [/admin/orders/[id]](app/admin/(authed)/orders/[id]/page.tsx) — line items, timeline, status change, mark-paid (with reference), tracking, add note
- [x] Deployed

### Decisions in Phase 5a
- **Payment provider is abstract from day one.** Phase 5b wires Razorpay/Stripe behind the same `PaymentProvider` interface — zero changes to `/bag`, order creation, admin.
- **Order items snapshot everything** (slug, name, kind, image, category, unit price). Product edits can't retroactively change historical orders.
- **Cart cookie is low-trust.** Server re-resolves pricing and availability on every render. Cookie just says "which products" and "how many".
- **Order number = `DT-<id padded to 6>`.** Human-readable, derivable from id, no sequence table needed.
- **/outfits converted to Server Component shell + client grid** (same split pattern as `/shop`). Still renders the hardcoded LOOKS — real collections come later.
- **Stock decrements on order creation, not on payment confirm.** Appropriate for one-of-one brand (locks the piece immediately). Phase 5b will add a 15-min hold timeout so unpaid carts don't permanently lock inventory.

## Phase 5b — Razorpay Standard Checkout ✅

- [x] Razorpay picked (India-first — guest checkout, INR, UPI/cards/netbanking in one modal).
- [x] [lib/payment/razorpay.ts](lib/payment/razorpay.ts) — `razorpayProvider.createIntent()` calls Razorpay Orders API via fetch + Basic auth; `verifyPaymentSignature()` uses `crypto.subtle` HMAC-SHA256 with constant-time compare. The npm `razorpay` SDK uses Node http and doesn't run on Workers, so we skip it entirely.
- [x] [lib/payment/index.ts](lib/payment/index.ts) — `getPaymentProvider()` branches on `RAZORPAY_KEY_SECRET` env; falls back to manual.
- [x] [/api/payment/razorpay/verify](app/api/payment/razorpay/verify/route.ts) — POST { razorpay_order_id, razorpay_payment_id, razorpay_signature, order_number } → match against `orders.paymentRef` → HMAC verify → flip to `paid`, store `payment_id` on `paymentRef`, log timeline event. Idempotent on already-paid orders; signature mismatches log an event + return 400.
- [x] [/order/[number]](app/order/[number]/page.tsx) renders [RazorpayCheckout](app/order/[number]/_components/razorpay-checkout.tsx) when `status=pending_payment` + `paymentProvider=razorpay`. Auto-opens the modal when `?pay=1` (set by placeOrder redirect), lets the user re-open on dismiss, shows errors on `payment.failed`.
- [x] Checkout.js loaded dynamically on first visit; `window.Razorpay` reused on retry. Theme colour pulled from brand (`#a3405a`).
- [x] Order copy swaps: "one last step — pay." when pending, "thank you — it's yours." post-verify.
- [x] Secrets uploaded: `wrangler secret put RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` (test keys — rotate to live before launch). `NEXT_PUBLIC_RAZORPAY_KEY_ID` lives in `.env.local` (inlined at build time).
- [x] [env.d.ts](env.d.ts) typings added for all three vars.
- [x] Deployed (version `cb9b789d-24f4-4062-8558-3b731561bd9e`)

### Decisions in Phase 5b
- **Fetch over SDK.** The `razorpay` npm package imports Node's `http`, which crashes on Workers. REST + Basic auth is 20 lines and runs on both runtimes unchanged.
- **Signature verify with Web Crypto.** `crypto.subtle` + HMAC-SHA256 works on Workers and Node, no polyfill. Constant-time string compare on the hex output.
- **Modal auto-open on `?pay=1`, manual-open on direct revisits.** Fresh checkouts land on the confirmation page with the modal already up; refreshing or sharing the URL doesn't re-trigger — the user clicks PAY NOW.
- **`paymentRef` lifecycle**: pre-paid holds `rzp_order_xxx`, post-paid overwritten with `rzp_payment_xxx`. Both values logged to `order_events` for full audit history.
- **Already-paid treated as success.** Double-clicks or retries on the verify endpoint return `{ ok: true, alreadyPaid: true }` rather than erroring out. The admin UI still shows one timeline entry (idempotent write).
- **No webhook yet.** The modal `handler` callback is the capture path. Add `/api/webhook/payment/razorpay` + unpaid-hold timeout (cron-triggered) if we need server-side settlement notifications for refunds / payment.failed from UPI collect / etc. Current flow already handles happy-path + user-dismiss.

### Deferred
- **Webhook endpoint + unpaid-hold timeout.** Needed when we want authoritative settlement regardless of whether the browser callback fires. Low priority for one-of-one brand where orders are low-volume and admin eyeballs each.
- **Live keys rotation.** Swap test → live once compliance verification is complete on the Razorpay dashboard.

## Phase 5c — Email ✅

- [x] `RESEND_API_KEY` uploaded via `wrangler secret put` 2026-11-30; mirrored into `.env.local` for `next dev`.
- [x] [lib/email/order-confirmation.ts](lib/email/order-confirmation.ts) — `sendOrderPaidEmail(db, orderId)`: loads order+items+settings, renders inline-styled HTML (peach/moss brand palette), fires via the shared `getEmailProvider()`. Idempotent — skips if an `email` timeline event already logs a prior send. Failures are caught + logged to the order timeline (never flips an HTTP response).
- [x] Trigger wired at three capture points:
  - [/api/payment/razorpay/verify](app/api/payment/razorpay/verify/route.ts) — after signature validation + status flip
  - [orders.changeOrderStatus](app/admin/(authed)/orders/actions.ts) — only on first transition into `paid` (not subsequent paid↔paid toggles)
  - [orders.markOrderPaid](app/admin/(authed)/orders/actions.ts) — manual admin mark-paid
- [x] [/api/checkout/lead](app/api/checkout/lead/route.ts) — POST endpoint upserts an open lead (one per email) with current cart snapshot + subtotal. Fired from the client-side `/bag` details form on email blur via `keepalive: true`.
- [x] [placeOrder](lib/orders/create.ts) marks all matching open leads for that email as `convertedOrderId` after a successful order insert.
- [x] [lib/email/recovery.ts](lib/email/recovery.ts) — `sendCartRecoveryEmail(db, leadId)`: renders a "your bag is waiting" email with the preserved cart items + a "Finish checkout →" CTA back to `/bag`. Stamps `recoverySentAt` + returns provider + message id.
- [x] [/admin/leads](app/admin/(authed)/leads/page.tsx) — split view of open vs recently-converted leads, pieces + subtotal + relative timestamps, per-row **Send recovery** (or **Resend**) + **Delete**. Every action audit-logged via `lib/audit/log`.
- [x] Sidebar nav updated — "Leads" now sits under Sales.
- [x] Deployed (version `9a9d3e6b-dd87-4f87-99cf-cc1665934b42`)

### Decisions in Phase 5c
- **Order confirmation on `paid`, not on `created`.** For gateways (Razorpay), unpaid orders shouldn't trigger a receipt. For manual, admin controls the moment. The same template serves both paths.
- **Idempotent send check uses the order timeline, not a flag column.** A new flag would've been a schema migration; scanning for an `email` event whose message starts with "Order confirmation sent" is free. False positives would require admin to have manually typed that exact string into a note — not worth defending against.
- **Lead capture on email blur, not on form submit.** Captures the shoppers who type their email and then wander off — the actual "abandoned cart" segment. Submit-only capture would convert every lead immediately, defeating the purpose.
- **Manual admin trigger, not cron-scheduled recovery.** Same OpenNext constraint as Queues (no `scheduled()` export on the generated Worker entry). Admin-eyeballed send is also fairer for a one-of-one brand — they can choose when + whether to nudge a specific shopper.
- **Per-email dedup in `/api/checkout/lead`.** One open lead per email ever. Subsequent blurs refresh `lastSeenAt` and the cart snapshot instead of inserting new rows.
- **Fallback-safe `email_from`.** If `settings.email_from` isn't configured, the Resend adapter falls back to `distract <onboarding@resend.dev>` — their shared dev sender — so emails land somewhere even before DNS verification.

## Phase 6a — Invoices ✅

- [x] Migration [0005_invoices.sql](migrations/0005_invoices.sql) applied — `invoices` with full snapshot fields
- [x] Drizzle schema + relation to `orders`
- [x] [lib/invoices/company.ts](lib/invoices/company.ts) — hardcoded company/GSTIN/PAN (Phase 11 moves this to Settings)
- [x] [lib/invoices/create.ts](lib/invoices/create.ts) — `issueGstInvoice` + `recordInternationalInvoice`, snapshot everything at issue time
- [x] [lib/invoices/pdf.ts](lib/invoices/pdf.ts) — pdf-lib PDF: header with company+GSTIN, bill-to/ship-to, items table, CGST/SGST/IGST breakdown, grand total, amount in words
- [x] [lib/email/*](lib/email/) — `EmailProvider` interface + `none` (logs) + `resend` adapters; auto-picks based on `RESEND_API_KEY`
- [x] Admin invoice actions — issue GST, upload international (URL), send email, delete
- [x] [/admin/invoices](app/admin/(authed)/invoices/page.tsx) list + [/[id]](app/admin/(authed)/invoices/[id]/page.tsx) detail
- [x] [/admin/invoices/pdf/[id]](app/admin/(authed)/invoices/pdf/[id]/route.ts) — streams fresh PDF from snapshot; international redirects to the external URL
- [x] Invoice section wired into [/admin/orders/[id]](app/admin/(authed)/orders/[id]/page.tsx); auto-switches GST form vs International upload based on ship country
- [x] Auto-email on issue (toggleable); logs to timeline whether sent or just logged
- [x] Deployed

### Decisions in Phase 6a
- **PDF on-the-fly from snapshot, no file storage.** Each view regenerates deterministically. Admin edits to the order never retroactively change issued invoices.
- **International PDFs use a URL field today.** When R2 lands, swap the URL input for file upload — schema's `external_pdf_key` already fits R2 keys.
- **Email gracefully degrades.** No `RESEND_API_KEY` → `none` provider logs the intent; UI shows "sent 0×". Set the secret later and sends just start working.
- **Invoice numbers simple sequential** (`DT-INV-NNNNNN`). FY-based numbering can land as a Phase 11 settings change.
- **GST on `(subtotal − discount + shipping)`**, rate per invoice (basis points). Intrastate = CGST+SGST, interstate = IGST — auto by comparing company.state to ship.state.
- **Company info hardcoded** in [lib/invoices/company.ts](lib/invoices/company.ts) with `UPDATE-ME` placeholders for GSTIN/PAN — fix before the first real invoice ships.

## Phase 7 — Advanced discounting ✅

- [x] Migration [0006_discounts.sql](migrations/0006_discounts.sql) applied — `discounts` + `discount_usages`
- [x] Drizzle schema for both tables + relations
- [x] [lib/discounts/types.ts](lib/discounts/types.ts) — typed ParsedDiscount, AppliedDiscount, RejectedDiscount
- [x] [lib/discounts/parse.ts](lib/discounts/parse.ts) — raw row → typed, safe JSON decoding
- [x] [lib/discounts/evaluate.ts](lib/discounts/evaluate.ts) — rule checker (min cart, usage caps, date range, first-order-only, scope match)
- [x] [lib/discounts/apply.ts](lib/discounts/apply.ts) — per-type math (percent / flat / free_shipping / BXGY / tiered / freebie) + stackability resolution (non-stackable → pick the biggest)
- [x] Cart integration — `resolveCart` accepts `{ codeInput, customerEmail }`; discounts auto-evaluate every render
- [x] Code cookie (`dt_discount`) + `applyDiscountCode` / `removeDiscountCode` actions
- [x] /bag UI — "have a code?" input, applied-code chip, per-discount line in summary, free-shipping strikethrough, freebie line item ("FREE")
- [x] Checkout re-resolves with customer email so per-customer / first-order rules apply correctly at place-order time
- [x] placeOrder writes to `discount_usages` + increments `discounts.usage_count` atomically; logs each application as an order event
- [x] [/admin/discounts](app/admin/(authed)/discounts/page.tsx) list + [new](app/admin/(authed)/discounts/new/page.tsx) + [edit](app/admin/(authed)/discounts/[id]/page.tsx)
- [x] Form supports all 6 types with fields revealed by type; all 4 scopes (order / products / categories / customers)
- [x] Pause / archive / delete with usage history preserved (foreign key cascade kept intentionally conservative — delete is permanent)
- [x] Deployed

### Decisions in Phase 7
- **Stackable defaults off.** Admin must opt in — prevents accidental 50% + free ship + BXGY free piling up.
- **Non-stackable resolution = pick the biggest.** Fair to customer, predictable for admin. Stackable discounts combine on top.
- **Discounts are atomic at placeOrder.** `usage_count` bumps alongside the order insert; `discount_usages` is the source of truth for per-customer limit checks.
- **Freebies render as free line items** in the cart (qty + `isFreebie` flag + "FREE" label) rather than hidden math.
- **Tiers encoded as a compact string** (`1000=5; 3000=10; 5000=15`) in the admin form, stored as structured JSON in DB. Trade-off: slightly less UX polish, but keeps the form reasonable to render.
- **Scope JSON stored opaquely** per scope type (product_ids / category names / emails). Parsing errors fall back to empty scope — one bad row can't crash the engine.
- **Customer scope requires email at checkout to match.** During browsing it just surfaces as "please provide your email at checkout" rather than silently hiding the discount.

## Phase 8 — Inventory ✅

- [x] Migration [0007_inventory.sql](migrations/0007_inventory.sql) applied — `products.low_stock_threshold` + `stock_events` audit table
- [x] Drizzle schema for `stock_events` + `lowStockThreshold`
- [x] [lib/inventory/adjust.ts](lib/inventory/adjust.ts) — `adjustStock` (delta + log), `setStock` (absolute + log), `releaseOrderStock` (per-item restore)
- [x] placeOrder decrements via `adjustStock` with `kind='order_reserve'` — every deduction is audited
- [x] Order status change → `cancelled` / `refunded` auto-releases stock via `releaseOrderStock`
- [x] Product edit sets stock via `setStock` → audited with `kind='product_edit'`; low-stock threshold editable from product form
- [x] Bulk upload logs `initial` on insert and `bulk_update` on existing-row stock change
- [x] Admin [/admin/inventory](app/admin/(authed)/inventory/page.tsx) — summary cards (out / low / healthy), search + category + state filter, sorted so critical rows surface first
- [x] [/admin/inventory/[id]](app/admin/(authed)/inventory/[id]/page.tsx) — full stock history with event kind pills, deltas, stock-after, actor; delta-adjust + absolute-set controls
- [x] Low-stock pill on [/admin/products](app/admin/(authed)/products/_components/products-table.tsx) list (orange "low" when 0 < stock ≤ threshold)
- [x] Deployed

### Decisions in Phase 8
- **No separate `reserved_stock` column.** For a one-of-one brand it just adds complexity. `products.stock` is the truth; cancels add back.
- **`stock_events` is the audit trail, not the source of truth.** Current stock lives on `products.stock`; events just explain how it got there.
- **Order release on cancel/refund is idempotent against status.** Only releases when transitioning INTO those states, not every save.
- **Reopening a cancelled order doesn't auto-re-decrement.** Rare edge case; we log a timeline warning and let admin reconcile manually from `/admin/inventory`.
- **Default threshold = 1.** Matches the "last one!" note the brand already uses; admin can override per product.

## Phase 9 — Blog ✅

- [x] Migration [0008_blog.sql](migrations/0008_blog.sql) applied — `blog_posts`, `blog_tags`, `blog_post_tags`
- [x] Drizzle schema + relations
- [x] [lib/blog/queries.ts](lib/blog/queries.ts) — `listPublishedPosts`, `getPublishedPostBySlug`, `getPostById`, `listRecentPosts`, `estimateReadingMinutes`; public visibility via `status='published' AND published_at <= now`
- [x] Tiptap editor [app/admin/(authed)/blog/_components/tiptap-editor.tsx](app/admin/(authed)/blog/_components/tiptap-editor.tsx) — custom toolbar (H1/H2/H3, bold/italic/strike/code, lists, blockquote, HR, link, image, undo/redo), URL prompts for links + images, outputs both HTML + Tiptap JSON into hidden inputs
- [x] Server actions: `createPost`, `updatePost`, `deletePost`; tags auto-create inline from comma-separated input; reading time estimated from HTML on save
- [x] Admin [/admin/blog](app/admin/(authed)/blog/page.tsx) list — status pill, scheduled pill when `published_at > now`, excerpt, updated/published timestamps
- [x] Admin [/admin/blog/new](app/admin/(authed)/blog/new/page.tsx) + [/admin/blog/[id]](app/admin/(authed)/blog/[id]/page.tsx) — PostForm with Tiptap body, SEO fields, cover URL, tags, status + optional `published_at` for scheduling
- [x] Public [/blog](app/blog/page.tsx) — card grid with cover, excerpt, tag chips, author/date/reading-time; optional `?tag=slug` filter
- [x] Public [/blog/[slug]](app/blog/[slug]/page.tsx) — full post with cover, body (rendered HTML), tags, related posts
- [x] [blog.css](app/blog/blog.css) — body typography scoped to `.blog-body` so Tiptap's admin CSS doesn't leak
- [x] `generateMetadata` on post page → proper OG title/description/image + article type
- [x] JOURNAL nav link added to [SiteHeader](components/site-header.tsx) + [HomeHeader](components/site-header.tsx)
- [x] Deployed

### Decisions in Phase 9
- **Status = `draft | published` only; future `published_at` = scheduled.** No cron needed — the public query filters `published_at <= now`. Admin sees "scheduled" pill in the list when applicable.
- **Body stored as HTML (authoritative) + JSON (for round-trip editor fidelity).** HTML is what gets rendered; JSON lets the editor reload with exact cursor/node state.
- **Tiptap toolbar built from scratch**, not using the editor's provided UI. Zero Tiptap branding leaks through. StarterKit + three extensions (Link, Image, Placeholder).
- **No sanitize pass on body HTML.** Posts are authored by trusted admins via Tiptap. If posts ever come from untrusted sources (comments, submissions), add DOMPurify at render time.
- **Images by URL today.** Phase 4b will add drag-drop upload; the URL-based `src` keeps working either way.
- **Tags auto-create** from the comma-separated input — avoids a separate "manage tags" screen for Phase 9. Dedup via `UNIQUE(slug)`.
- **Reading time estimated server-side** from stripped body HTML (~220 wpm). Cheap, decent accuracy.

### Deferred
- Sitemap entries for blog posts — Phase 11 SEO polish.
- Drag-drop image upload in editor — waits on R2.
- Tag management page (list, rename, delete, usage stats) — can come when there are enough tags to matter.

## Phase 10 — Dashboard ✅

- [x] [lib/dashboard/queries.ts](lib/dashboard/queries.ts) — single-pass SQL with CASE sums for all windows (today / 7d / 30d / lifetime), excludes cancelled/refunded from revenue
- [x] `getDashboardStats` — revenue + order counts per window + AOV + pipeline counts + catalogue counts + stock/lead/post alert counts
- [x] `getOrdersPerDay(14)` — zero-filled 14-day series via `date(unixepoch)` grouping
- [x] `getTopCategories` + `getTopProducts` — aggregates on `order_items` snapshot columns (so deleted products still appear in history)
- [x] `getRecentOrders` + `getLowStockProducts`
- [x] [app/admin/(authed)/_components/dashboard-ui.tsx](app/admin/(authed)/_components/dashboard-ui.tsx) — `KpiCard`, `HBarChart`, `Section` primitives (pure CSS, no chart library)
- [x] [/admin dashboard](app/admin/(authed)/page.tsx): 4 KPI cards → 6-wide alert strip → 14-day bar chart + top categories → top products + recent orders → low-stock grid → catalogue counts
- [x] Every stat is a Link into the filtered admin view (e.g. "Out of stock" → `/admin/inventory?filter=out`)
- [x] Graceful empty states on every section ("No orders yet.", "All stocked up.")
- [x] All queries fire in parallel via `Promise.all`
- [x] Deployed

### Decisions in Phase 10
- **No chart library.** CSS-only horizontal bars — same style as Agnira's dashboard. Fast, zero bundle cost, easy to restyle.
- **Revenue excludes `pending_payment`, `cancelled`, `refunded`.** Only money we actually expect to collect. Orders count includes everything (useful for funnel).
- **Top categories/products aggregate from `order_items.*_snapshot`**, not current product rows. Keeps historical dashboards accurate even after a product gets deleted or renamed.
- **Zero-filled time series.** The chart always shows 14 bars even if most are empty — prevents weird gaps and keeps the visual cadence.
- **Dropped "conversion rate" from scope.** Needs visitor tracking we don't have yet. AOV + order volume cover most of the signal for a one-of-one brand.
- **All KPIs rendered server-side.** Force-dynamic, re-queries on every load. For a single-digit-admin-concurrent site this is fine; add caching later if the query count becomes a cost concern.

## Phase 11 — Users + Settings polish ✅

- [x] Migration [0009_settings_users.sql](migrations/0009_settings_users.sql) applied — `store_settings` (K/V) + `admin_audit_log`
- [x] Drizzle schema + types
- [x] [lib/settings/types.ts](lib/settings/types.ts) — typed `Settings` + `SETTINGS_DEFAULTS` + `SETTING_GROUPS` (drives admin form)
- [x] [lib/settings/queries.ts](lib/settings/queries.ts) — `getSettings` merges DB rows over defaults; `updateSettings` upserts
- [x] [lib/audit/log.ts](lib/audit/log.ts) — generic `audit()` helper
- [x] [lib/auth/require-admin.ts](lib/auth/require-admin.ts) — `requireRole(minimum)` enforces role hierarchy (editor < admin < super-admin)
- [x] [session.ts](lib/auth/session.ts) now carries `role` + `displayName`; [/api/admin/session](app/api/admin/session/route.ts) looks up `admin_users` and **rejects** anyone not in the table or disabled
- [x] [AnnouncementBar](components/announcement-bar.tsx) reads `announcement_text` from settings
- [x] Invoice PDF + email FROM address + GST rate + invoice create logic all read from settings (replaced hardcoded `COMPANY` constant)
- [x] Cart shipping reads `shipping_flat_paise` + `free_shipping_above_paise` from settings
- [x] [/admin/settings](app/admin/(authed)/settings/page.tsx) — grouped form (Company / Shipping & tax / Email & storefront) + recent-activity audit side-panel
- [x] [/admin/users](app/admin/(authed)/users/page.tsx) — super-admin-only list + invite (creates Firebase user via REST + admin_users row) + role change + enable/disable + delete; prevents self-disable/delete
- [x] Every mutation on settings/users writes to `admin_audit_log`
- [x] Deployed

### Decisions in Phase 11
- **Settings as K/V, not a wide row.** Adding a setting = adding one TS key + one default. No schema migration. The admin form is driven by `SETTING_GROUPS`, so new fields appear automatically once added to types.ts.
- **Role gate is enforced in-handler, not in middleware.** `requireRole('super-admin')` at the top of users actions, `requireRole('admin')` for settings. Avoids stale role in proxy cookie checks (cookie just has signature + `role`, DB has the truth; a demoted admin's cookie would still pass the old gate in proxy — layout refresh picks up the new role).
- **Login hardening is strict.** `/api/admin/session` now 403s anyone whose Firebase UID isn't in `admin_users`. The initial admin must be seeded into `admin_users` manually (we did this in the 0001 migration for Nihar).
- **Invite password is admin-chosen.** Simpler than a magic-link flow for now. User can change via Firebase self-service later. If this gets painful, swap to a token-based invite link in a Phase 11b.
- **Self-protection on disable + delete.** You can't lock yourself out.
- **COMPANY constant deleted.** [lib/invoices/company.ts](lib/invoices/company.ts) kept as a historical file but no longer imported — all consumers now go through `getSettings`.
- **Audit log is append-only.** No edit/delete endpoints. If we ever need to prune, we add a retention job.

---

## Completion summary (2026-11-29)

All 12 locked modules shipped and live:

| # | Module                  | Phase | URL |
|---|-------------------------|-------|-----|
| 1 | Dashboard               | 10    | `/admin` |
| 2 | Products + media        | 1     | `/admin/products` |
| 3 | Bulk upload             | 4a    | `/admin/bulk-upload` |
| 4 | Orders                  | 5a    | `/admin/orders` |
| 5 | Invoices                | 6a    | `/admin/invoices` |
| 6 | Discounts               | 7     | `/admin/discounts` |
| 7 | Inventory               | 8     | `/admin/inventory` |
| 8 | Checkout leads (schema) | 5a    | (table ready; UI not surfaced — add when email recovery lands) |
| 9 | Users                   | 11    | `/admin/users` |
| 10 | Settings                | 11    | `/admin/settings` |
| 11 | Home-page CMS           | 3     | `/admin/home` |
| 12 | Blog                    | 9     | `/admin/blog` + `/blog` |

### Still waiting on external
- ~~**R2 bucket**~~ → ✅ done 2026-11-30 (Phase 4b)
- ~~**Payment gateway choice**~~ → ✅ Razorpay test keys live 2026-11-30 (Phase 5b). Swap to live keys after verification.
- ~~**Resend API key**~~ → ✅ done 2026-11-30 (Phase 5c). Still need to verify a custom sender domain in Resend before `email_from` can leave `onboarding@resend.dev`.

---

## Decisions log

Record non-obvious choices here as we make them.

- **2026-11-28** — One app (admin inside Next.js), not a separate Vite SPA. Reason: single deploy, shared types, shared auth session.
- **2026-11-28** — Firebase Auth over custom session cookies. Reason: user preference.
- **2026-11-28** — Bulk upload uses image URLs in sheet + ETL converts to WebP server-side. Reason: keeps R2 lean, enforces format consistency.
- **2026-11-28** — Skipped from Agnira: WhatsApp, diamond pricing, gold rates, export invoices-as-separate-module, try-on, pricing calculator, Sequel courier, hallmark/vermeil cert, marketing campaigns, credit notes, no-media report, margin analysis. Reason: not relevant to distrac.t.
- **2026-11-28** — Next.js 16: middleware is now called `proxy` (`proxy.ts` in root, runtime fixed to `nodejs`, no edge support). Our auth gate lives there as an optimistic redirect; `app/admin/layout.tsx` is the authoritative gate.
- **2026-11-28** — Session strategy: Firebase verifies identity client-side → ID token POSTed to `/api/admin/session` → server verifies via JWKS (jose) → mints HMAC JWT in an httpOnly cookie. All subsequent admin requests use the cookie, no Firebase round-trip per request.
- **2026-11-28** — Image conversion: `@cf-wasm/photon` instead of `sharp`. Reason: Workers can't run native binaries; wasm port works on Workers runtime.
- **2026-11-28** — Bulk-upload parsing: `exceljs` + `csv-parse` instead of `xlsx`. Reason: SheetJS has unresolved prototype-pollution + ReDoS advisories.
- **2026-11-28** — Admin uses Next.js Server Actions for mutations, not REST API routes. Reason: simpler, fewer moving parts, type-safe end-to-end. External API comes later if/when needed.
- **2026-11-28** — Remote-only D1 (no local). Reason: user direction. `next dev` won't have D1 access; test cycles go through `npm run cf:deploy`.
- **2026-11-28** — Storefront routes use `force-dynamic` + action-triggered `revalidatePath`, not ISR. Reason: simpler mental model (read is always fresh), writes are rare, catalogue is small. Can swap to ISR with `revalidate = 60` later if latency becomes a problem.
- **2026-11-28** — `/shop` keeps client-side filter/sort via `ShopGrid` client child. Reason: fetch is cheap at this catalogue size (<100 products), client state keeps interaction snappy without a server round-trip per chip click. Server-side URL-param filtering swaps in later if the catalogue grows past a few hundred.
- **2026-11-28** — Home CMS uses fixed block kinds (no "add new section type" in admin). Reason: the design is intentional, free-form page builders invite drift. New kinds = code change. The 5 kinds cover the shipped design; adding a new kind is cheap when needed.
- **2026-11-28** — Home block images as URL strings in JSON, not FK to `media_assets`. Simpler for Phase 3. Phase 4 adds a media-picker modal that writes into these same URL fields (compatible).
- **2026-11-28** — Bulk upload split into **4a (now, no R2)** and **4b (ETL + Queues, after R2 lands)**. Reason: parsing + validation + committing products doesn't depend on R2; the ETL is a layer on top of media URL storage. User explicitly asked to not pre-build the R2 paths.
- **2026-11-28** — `exceljs` ships as the XLSX parser — adds ~800 KB gzipped to the bundle (total now ~2.27 MB / ~10 MB Worker limit). Alternative `xlsx` (SheetJS) rejected earlier for security advisories.
- **2026-11-28** — Phase 5 split into **5a (cart + orders + manual payment)** / **5b (real gateway)** / **5c (email)**. Reason: user asked to build the connections but not wire the gateway. `PaymentProvider` interface + `manual` adapter mean 5b is a drop-in change with no surgery on checkout.
- **2026-11-28** — Cart is cookie-based (`dt_cart`), not server-side. Reason: no customer accounts yet, and server re-resolves pricing/availability on every render so the cookie is low-trust. Server-side carts land only when customer accounts do.
- **2026-11-28** — Order items snapshot the product (slug/name/kind/image/category/unit price). Reason: catalogue edits should never change historical orders.

## Notes / gotchas

- `AGENTS.md` at repo root is auto-generated by `next dev` — commit changes to it with code so the tree stays clean (per its own instructions).
- Workers CPU + memory limits → bulk imports > 100 rows must go through Cloudflare Queues, not sync request handler.
- Firebase ID token verification on Workers = JWKS fetch + JWT verify (no Firebase Admin SDK, it's Node-only). `jose`'s `createRemoteJWKSet` handles caching + key rotation.
- Next.js 16 async-APIs: `cookies()`, `headers()`, `params`, `searchParams` all return Promises. Always `await` them.
- Next.js 16 proxy runtime is Node — you can use `jose`, `node:crypto`, etc. directly. No edge-runtime constraints.
- `npm audit` lingering warnings are dev-only or unreachable — do **not** `npm audit fix --force`, it downgrades firebase to v9 and drizzle-kit to v0.18 (both breaking).
- After adding new routes, run `npx next typegen` if `tsc` complains about stale `.next/dev/types/validator.ts`.
