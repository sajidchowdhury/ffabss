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

## Quick start (local development)

```bash
bun install                 # install dependencies
bun run db:push             # create/update SQLite schema
bun run db:seed             # seed structure + নমুনা sample data
bun run dev                 # http://localhost:3000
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
commit is pushed to `main`; the launch tag is `v1.0.0`.
