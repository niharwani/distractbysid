# distrac.t

> a little garden of vintage treasures — hand-painted bangles, beaded purses, charm necklaces and curated outfits, each one sent to just one home.

Full-stack storefront + admin CMS for the **distrac.t** brand. Single Next.js app deployed to Cloudflare Workers via OpenNext, with D1 (SQL), R2 (media/PDFs), Firebase Auth, Razorpay checkout and Resend email.

- **Live:** [distract.distract.workers.dev](https://distract.distract.workers.dev)
- **Planned domain:** `distractbysid.com` (DNS cut-over pending)

---

## Stack

| Layer           | Tech                                                      |
| --------------- | --------------------------------------------------------- |
| Framework       | Next.js 16 (App Router)                                   |
| Runtime         | Cloudflare Workers via `@opennextjs/cloudflare`           |
| Database        | Cloudflare D1 (SQLite) + `drizzle-orm` / `drizzle-kit`    |
| Media storage   | Cloudflare R2                                             |
| Image pipeline  | `@cf-wasm/photon` (WebP encode, workerd-compatible)       |
| Auth            | Firebase Auth (client) + JWKS verify via `jose` (server)  |
| Session         | HMAC-signed JWT in `httpOnly` cookie                      |
| Payments        | Razorpay Standard Checkout (REST + Web Crypto signature)  |
| Email           | Resend (with graceful `none` fallback)                    |
| PDFs            | `pdf-lib` (streamed from DB snapshots, no file storage)   |
| Rich text       | Tiptap (custom toolbar, no editor branding)               |
| Bulk ingest     | `exceljs` + `csv-parse` with chunked HTTP commit          |

---

## Features

**Storefront**
- Home page (CMS-driven block renderer: hero, category grid, fresh picks, outfits teaser, tenets, testimonials)
- `/shop` — full catalogue with client-side filter/sort
- `/product/[slug]` — gallery + variants + related products
- `/outfits` — curated looks
- `/bag` — cart, discount code input, two-step checkout, abandoned-cart lead capture on email blur
- `/order/[number]` — Razorpay modal + post-pay confirmation
- `/blog` + `/blog/[slug]` — Tiptap-authored journal with tag filtering
- `/about` — brand story

**Admin** (`/admin`, Firebase + role-gated)
- Dashboard — KPIs, 14-day revenue chart, top categories/products, alerts
- Products + media manager + variants + per-category kind picker
- Bulk upload (XLSX/CSV → validate → chunked commit → image ETL → WebP → R2)
- Orders — timeline, mark-paid, tracking, auto emails
- Invoices — auto GST (domestic) or uploaded PDF (international), on-the-fly PDF from snapshot
- Advanced discounts — percent / flat / free shipping / BXGY / tiered / freebie, 4 scopes
- Inventory — stock events audit trail, low-stock alerts, delta + absolute adjustments
- Leads — abandoned-cart capture + admin-triggered recovery emails
- Home-page CMS — orderable block editors
- Blog — Tiptap editor with upload, tags, scheduling
- Users — Firebase-backed admin accounts with role hierarchy (super-admin / admin / editor)
- Settings — K/V store for company, shipping, tax, email, announcement bar
- Audit log — append-only trail of every mutation

---

## Getting started

### Prerequisites

- Node.js 20+
- A Cloudflare account with `wrangler` configured
- A Firebase project with Email/Password sign-in enabled

### Install + run

```bash
npm install
cp .env.example .env.local   # fill in Firebase + Razorpay keys
npm run dev
```

> **Note:** `next dev` runs on the local Node runtime. D1 and R2 bindings are only available when running via `wrangler` (see Deploy below). The local dev loop is best for layout and component iteration; data-dependent flows should be tested via `npm run cf:preview` or a staging deploy.

### Database

```bash
npm run db:migrate   # applies migrations/*.sql to remote D1
npm run db:seed      # seeds products + home blocks
```

Migrations live in [migrations/](migrations/). The Drizzle schema in [lib/db/schema.ts](lib/db/schema.ts) mirrors them.

### Deploy

```bash
npm run cf:preview   # OpenNext build + local Worker preview
npm run cf:deploy    # OpenNext build + deploy
```

Secrets are set once via `wrangler secret put`:

```bash
wrangler secret put SESSION_COOKIE_SECRET    # openssl rand -hex 32
wrangler secret put RESEND_API_KEY
wrangler secret put RAZORPAY_KEY_ID
wrangler secret put RAZORPAY_KEY_SECRET
```

Public vars (`FIREBASE_PROJECT_ID`, `R2_PUBLIC_URL`) live in [wrangler.jsonc](wrangler.jsonc).

### First admin

New admin users must exist in both Firebase **and** the `admin_users` table. The first row is seeded in [migrations/0001_core.sql](migrations/0001_core.sql); subsequent admins are invited from `/admin/users` (super-admin only).

---

## Project layout

See [appstructure.md](appstructure.md) for the full tree, and [appcontext.md](appcontext.md) for the conventions and context an AI assistant needs to work in this repo.

```
app/            Next.js routes — storefront + /admin + /api
components/     Shared storefront components + home-block renderers
lib/            Server-side logic: db, auth, cart, orders, payment, email, ...
migrations/     D1 SQL migrations (source of truth; schema.ts mirrors them)
db/             Seed SQL
public/         Static assets
```

---

## Conventions

- **Server Actions over REST** for admin mutations. External REST surface only appears in [app/api/](app/api/) where it must (payment webhooks, session, media upload, lead capture).
- **Prices stored as paise (INTEGER)**. Forms accept rupees; convert on submit. Never floats.
- **Order items snapshot everything** (slug, name, image, category, unit price). Catalogue edits never retroactively mutate historical orders.
- **Remote-only D1.** No local D1 database — all development against the live `distract-db`. `cf:preview` / `cf:deploy` are the test loop for data flows.
- **Storefront routes use `force-dynamic` + action-triggered `revalidatePath`**, not ISR.
- **Image uploads go through R2 ETL** — Photon decode → WebP encode (max 1800px) → R2 PUT → store key (not URL).
- **Discount usage is atomic at `placeOrder`** — counts bump alongside the order insert.
- **Audit log is append-only.** Every settings/user/sensitive mutation writes a row via `lib/audit/log`.

---

## Historical context

[PROGRESS.md](PROGRESS.md) is the phase-by-phase build log with decisions and trade-offs. Useful when picking up unfamiliar areas of the codebase — read the relevant phase before making changes.

---

## License

Private — all rights reserved.
