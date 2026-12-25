# FABSS — ফল আড়তদার ব্যবসায়ী সমবায় সমিতি

Official association website and admin panel for the **Fruit Aratdar Business
Cooperative Society (FABSS)** — fully Bengali-language, dignified by design.

## What is this?

A complete association platform in one Next.js app:

**Public site (Bengali)**

- Homepage — DB-driven section engine (hero, stats, mission/vision, leader
  messages, previews, CTA) controlled from the admin panel
- আমাদের সম্পর্কে (About) — ordered rich-text sections + গঠনতন্ত্র PDF download
- কার্যনির্বাহী কমিটি (Executive Committee) — current committee, spotlight
  leaders, member cards, former-committee archive
- সদস্য পরিচিতি (Member Directory) — searchable, category-filtered, paginated
  directory with dignified per-member profile pages
- নোটিশ বোর্ড (Notice Board) — pinned/important badges, scheduling, category
  filters, attachments (PDF/images), view counter
- অভিযোগ ও সহযোগিতা (Complaint & Support Center) — public submission with
  tracking ID + private status tracking page
- SEO — per-page metadata/canonical/OG from settings, `sitemap.xml`,
  `robots.txt`, JSON-LD (NGO on home, Person/Article on details)

**Admin panel (`/admin`, Bengali)**

- 5 roles (§5.2 matrix): প্রধান প্রশাসক / প্রশাসক / সম্পাদক / কমিটি ব্যবস্থাপক /
  অভিযোগ ব্যবস্থাপক — enforced server-side on every endpoint
- Homepage section engine, leader messages, About sections, site settings
  (branding/contact/social/SEO)
- Committee, positions and member management with import/export
- Accounting (admin-only): income/expense heads and sub-heads, voucher entry,
  date-wise report, per-mode opening/closing balance and A4 print
- Notice CRUD with attachments, scheduling and status workflow
- Private complaint center with status history and assignees
- Media library, admin user management, activity logs

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router) + React 19 + TypeScript |
| Styling | Tailwind CSS 4 + shadcn/ui (New York) + Lucide icons |
| Database | SQLite via Prisma ORM (swap-friendly; MySQL-compatible column patterns) |
| Auth | JWT (HS256, `jose`) in an httpOnly 8h cookie + bcryptjs |
| Fonts | `next/font` — Hind Siliguri + Noto Serif Bengali (self-hosted) |
| Images | `next/image` + sharp (on-the-fly WebP) |
| Runtime | Bun (dev + scripts) |

Design system: Deep Forest Green `#1B4332`, Warm Gold `#C9A227`, Light Cream
`#FAF7F0`. Bengali digits everywhere via `lib/bangla.ts`; all timestamps render
in **Asia/Dhaka** time.

## How it's built

- **Routing** — two route groups: `src/app/(public)/` (public Bengali site)
  and `src/app/admin/` (login + panel behind `src/proxy.ts`, Next.js 16's
  middleware convention). Every data mutation goes through API routes under
  `src/app/api/` — no server actions.
- **Auth & RBAC** — login issues a JWT (HS256 via `jose`) in an httpOnly 8h
  cookie. Authorization is enforced twice: `requireRole()`/`can()` on every
  API route *and* the route-matrix in `proxy.ts`. Unknown records respond
  with `notFound()` (data-dignity principle — no existence leaks).
- **Validation & safety** — every endpoint parses input through zod schemas
  (`src/lib/validation.ts`); rich text is server-side sanitized; uploads pass
  extension + MIME + magic-number checks (images ≤ 2MB, PDF ≤ 5MB); login and
  public forms are rate-limited.
- **Settings** — key/value rows in `site_settings` (17 keys: branding,
  contact, social, SEO) with a cached reader (`src/lib/settings.ts`) that is
  invalidated on save, so header/footer/SEO update instantly.
- **Uploads** — files live in `storage/uploads/<folder>/<uuid>.ext`
  (outside `public/`, survives rebuilds/redeploys) and are served by the
  `/uploads/[...path]` route handler with a folder whitelist, UUID filename
  regex, immutable cache headers and a legacy `public/uploads` fallback.
  The shared upload endpoint is `POST /api/admin/upload` (media library
  records every file).
- **Self-healing dev DB** — `bun run dev` triggers `predev`:
  `prisma db push --skip-generate` + `scripts/ensure-seed.ts` (Node
  `child_process.spawn`, no Bun-only types). If the SQLite file was wiped
  (sandbox resets), the idempotent seed re-runs automatically.
- **About sections guaranteed** — the six fixed about sections are seeded in
  every environment (empty content in production) and `GET /api/admin/about`
  self-heals any database missing them, so `/admin/about` is never blank.
- **Design tokens & i18n** — Tailwind 4 theme tokens for the brand palette,
  Bengali serif headings (`Noto Serif Bengali`) + body (`Hind Siliguri`),
  `toBn()` digit helper, Asia/Dhaka timestamps.

## Quick start (local development)

```bash
bun install                 # install dependencies
bun run db:push             # create/update SQLite schema
bun run db:seed             # seed structure + নমুনা sample data
bun run dev                 # http://localhost:3000
                            # (predev: db push + ensure-seed self-heal)
```

Default super admin: `admin@fabss.org.bd` / `Fabss@2025`
(override with `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` before seeding).

> For production seeding see `docs/INSTALLATION.md` — production seed
> (`--production`) creates **structure + admin user only**, no sample data.

## Documentation

| Doc | Purpose |
|---|---|
| [docs/INSTALLATION.md](docs/INSTALLATION.md) | Setup, env vars, database, seeding |
| [docs/ADMIN_GUIDE_BN.md](docs/ADMIN_GUIDE_BN.md) | বাংলা অ্যাডমিন প্যানেল ম্যানুয়াল (সব প্যানেল) |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Production deploy, SSL, caching, env |
| [docs/BACKUP.md](docs/BACKUP.md) | SQLite backup strategy + restore drill |
| [docs/QUOTATION_BN.md](docs/QUOTATION_BN.md) | বাংলা কোটেশন — ওয়েবসাইট + অ্যাডমিন প্যানেল মূল্য তালিকা |
| [docs/SALES_SCRIPT_BN.md](docs/SALES_SCRIPT_BN.md) | বাংলা সেলস কল স্ক্রিপ্ট — সমবায় সমিতি প্রচারাভিযান |

## Business model (v1.1 — productization)

The platform is now being offered to other ব্যবসায়ী/ফল আড়তদার সমবায় সমিতি
across Bangladesh that lack a website:

- **One-time build & setup fee** — ৩০,০০০ টাকা campaign price (full
  feature-by-feature breakdown and Bangladesh-market justification in
  [docs/QUOTATION_BN.md](docs/QUOTATION_BN.md)).
- **Yearly domain + hosting fee** — ১০,০০০ টাকা/বছর (domain ২,০০০ + 4GB
  hosting ৮,০০০), covering SSL, backups, monitoring, security patches and
  minor content support.
- **Campaign target** — 50 cooperatives in year one; call playbook, objection
  handling, follow-up templates and KPI math in
  [docs/SALES_SCRIPT_BN.md](docs/SALES_SCRIPT_BN.md).

ffabss.com itself is the live reference/demo site for the sales team.

## Sample data policy

All seeded people/notices/complaints are fictional and clearly labeled
**নমুনা**. Real member data is added by the association's administrators
through the panel. Sample portraits in `public/images/samples/` are
AI-generated placeholders, not photographs of real persons.

## Out of scope (v1.0)

- Fruit market price module (explicitly excluded)
- Online member application (explicitly excluded — members are added by admins)

## Repository sessions

Built session-by-session (S0–S15) per `PROJECT_PLAN.md` — each session's
commit is pushed to `main`; the launch tag is `v1.0.0`. Post-launch hardening
sessions delivered: complaint-attachment removal + production security
hardening (`4a84b8b`), persistent upload storage (`1148239`), settings-driven
admin branding + self-healing dev DB (`083c348`), and guaranteed about
sections + Bun-type-free ensure-seed (`894e88d`).
