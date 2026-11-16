# FABSS — Master Project Plan & Session-Based Development Roadmap

**Organization:** ফল আড়তদার ব্যবসায়ী সমবায় সমিতি
**English Identity:** Fruit Aratdar Business Cooperative Society
**Short Name:** FABSS
**Document Type:** Architecture, Design & Phased Development Roadmap
**Version:** 1.0
**Status:** Approved plan awaiting Session 1 execution
**Repository:** https://github.com/sajidchowdhury/ffabss

---

## 0. How to Use This Document

This is the single source of truth for the entire project. It is split into
**session-based phases (S0–S15)**. Each session is a self-contained unit of
work that ends with:

1. Working, lint-clean code committed to the repo.
2. Browser-verified functionality (every golden path clicked and confirmed).
3. A conventional commit message and a push to `main`.

Rules that govern every session:

- **No session starts before its prerequisite sessions are merged and verified.**
- **No placeholder buttons, no dead links, no half-wired forms.** Anything
  rendered must work end-to-end.
- **Every public-facing piece of content must be admin-editable.** Nothing
  important is hardcoded into templates.
- **No invented facts.** Committee names, history, real member data come from
  the association. Seed/sample data is clearly marked as "নমুনা তথ্য" and is
  meant to be replaced by the administrator through the admin panel.
- Each session has a **Task ID** (e.g. `S4`, or `S8-a` / `S8-b` when a session
  is split into parallel sub-tasks). Sub-agents and contributors must be given
  this Task ID.

---

## 1. Stack Decision Note (Important — Read First)

The original brief specifies **Laravel + MySQL + Filament**. The delivery
environment for this project is a managed **Node.js sandbox** that runs
**Next.js 16 only** (no PHP runtime, single exposed port, SQLite-based
persistence). Therefore the implementation uses the following **1:1 mapping** —
every concept, module, table and permission from the Laravel brief survives
unchanged; only the engine changes.

| Original brief (Laravel world) | Implemented here | Notes |
|---|---|---|
| Laravel 12 (latest stable) | **Next.js 16 (App Router)** | Server Components + Route Handlers replace Controllers |
| Blade templates | **React 19 + TypeScript** components | Reusable components replace Blade partials/components |
| Filament admin panel | **Custom-built Bengali admin panel** (`/admin`) using shadcn/ui | Filament has no JS equivalent; a custom panel gives full control over Bengali UX, which Filament cannot offer natively |
| Eloquent ORM | **Prisma ORM 6** | Same models, same relations, typed queries |
| MySQL | **SQLite** via Prisma | Schema is datasource-agnostic; can be switched to MySQL by changing one line in `schema.prisma` when deploying to a PHP/MySQL host |
| Form Request validation | **Zod schemas** (shared client + server) | Single validation source, reused by `react-hook-form` |
| Laravel middleware | **Next.js middleware** + per-route role guards | `src/middleware.ts` protects `/admin/*` and `/api/admin/*` |
| Laravel Auth (bcrypt, sessions) | **bcryptjs + JWT in httpOnly cookie** (`jose`) | Same security properties: hashed passwords, signed sessions, CSRF-safe SameSite cookies |
| File Storage (`storage/app`) | `public/uploads/` + `media` DB table | Validated uploads, served through `next/image` |
| Artisan seeders/factories | **Prisma seed script** (`prisma/seed.ts`) | Same seeding strategy |
| Activity logs | `activity_logs` table + helper | Identical concept |

**Consequence:** the database design (Section 6), the admin structure
(Section 5), the API surface (Section 8) and all UX rules are portable to a
Laravel deployment later if the association ever migrates hosting. Nothing in
this plan throws away the original brief — it implements it faithfully on the
only stack this environment can run.

---

## 2. Product Definition

### 2.1 Vision

A premium digital home for the fruit aratdar (wholesale fruit trader)
community — a combination of:

1. A **premium corporate website** that builds instant trust.
2. A **digital business directory** that gives every member a professional,
   dignified online identity.
3. An **association information portal** (about, committee, notices).
4. An **internal management system** (admin panel) so the association runs its
   own website with **zero developer dependency**.

### 2.2 Audience & Tone

- Primary audience: fruit traders on **mobile phones**, many with limited
  technical literacy.
- Language: **simple, warm, respectful Bengali** everywhere. No technical
  jargon, no English fragments in user-facing text.
- Reading comfort: large type (17–18px base), high contrast, generous spacing.

### 2.3 The Member Dignity Principle (non-negotiable)

- Every member gets the **same professional card and profile design**.
- Featured members may be highlighted, but never ranked, compared, or given
  VIP labels that diminish others.
- No exposure of sensitive personal data (NID, documents).
- A member seeing their own profile should feel **proud**, not processed.

### 2.4 In Scope (v1)

| Module | Public | Admin |
|---|---|---|
| M1 Home | ✔ | Full section control (enable/disable/reorder/edit) |
| M2 About Us | ✔ | Rich-text sections, PDF constitution, reorder, publish |
| M3 Executive Committee | ✔ | Committees, positions, members, tenure, history |
| M4 Member Directory | ✔ | CRUD, import/export, categories, feature, visibility |
| M5 Notice Board | ✔ | Categories, scheduling, pinning, attachments, archive |
| M6 Complaint & Support | ✔ (form + tracking) | Status workflow, notes, assignment, history |
| Admin system | — | Dashboard, users/roles, settings, media, logs |

### 2.5 Explicitly Out of Scope (v1)

- Fruit market price module.
- Online membership application module.
- Payment/dues collection.
- Email/SMS notifications (listed as future enhancement).

---

## 3. System Architecture

### 3.1 High-Level Diagram

```
                        ┌──────────────────────────────────────────┐
                        │                 Browser                   │
                        │  (Public visitors • Members • Admins)     │
                        └──────────────┬───────────────────────────┘
                                       │ HTTPS
                        ┌──────────────▼───────────────────────────┐
                        │            Next.js 16 (single port)       │
                        │                                           │
                        │  ┌─────────────────────────────────────┐  │
                        │  │ Public site (Server Components,     │  │
                        │  │ SSR + revalidate caching)           │  │
                        │  │ /  /about  /committee  /members     │  │
                        │  │ /notices  /complaints               │  │
                        │  └─────────────────────────────────────┘  │
                        │  ┌─────────────────────────────────────┐  │
                        │  │ Admin app (Client Components)       │  │
                        │  │ /admin/*  — protected by middleware │  │
                        │  └─────────────────────────────────────┘  │
                        │  ┌─────────────────────────────────────┐  │
                        │  │ API layer (Route Handlers)          │  │
                        │  │ /api/*        public endpoints      │  │
                        │  │ /api/admin/*  role-guarded endpoints│  │
                        │  └─────────────────────────────────────┘  │
                        │  ┌───────────┐ ┌──────────────────────┐   │
                        │  │ middleware │ │ lib: auth • rbac •   │   │
                        │  │ (session) │ │ settings-cache • log │   │
                        │  └───────────┘ └──────────────────────┘   │
                        └───────┬──────────────────┬───────────────┘
                                │                  │
                     ┌──────────▼──────┐  ┌────────▼─────────┐
                     │ Prisma ORM      │  │ public/uploads/  │
                     │ (SQLite file)   │  │ validated media  │
                     └─────────────────┘  └──────────────────┘
```

### 3.2 Rendering & Data Strategy

| Concern | Strategy |
|---|---|
| Public pages | Server Components reading **Prisma directly** (no internal HTTP hop) with `revalidate` caching; interactive search/filter via URL search params + client fetch to `/api/*` using TanStack Query where needed |
| Admin app | Client Components + TanStack Query against `/api/admin/*` REST endpoints (per project rule: **API routes, not server actions**) |
| Settings | Loaded through a cached settings service (`lib/settings.ts`, in-memory TTL cache, invalidated on admin save) |
| Sessions | JWT (`jose`) in an httpOnly, SameSite=Lax cookie; bcrypt password hashing |
| Uploads | `POST /api/admin/upload` — type/size validated, stored under `public/uploads/{folder}/{uuid}.{ext}`, indexed in `media` table |
| Activity logging | Helper `logActivity()` called inside admin mutations |
| Caching | Per-page `revalidate` + settings memory cache; no external cache middleware |

### 3.3 Folder Structure (target)

```
src/
  app/
    (public)/            # public route group
      page.tsx           # home
      about/page.tsx
      committee/page.tsx
      members/page.tsx
      members/[code]/page.tsx
      notices/page.tsx
      notices/[slug]/page.tsx
      complaints/page.tsx
      complaints/track/page.tsx
    admin/
      login/page.tsx
      layout.tsx         # sidebar shell (auth-guarded)
      page.tsx           # dashboard
      homepage/…  about/…  committee/…  members/…
      notices/…  complaints/…  media/…  users/…  settings/…  logs/
    api/
      members/route.ts        members/[code]/route.ts
      notices/route.ts        notices/[slug]/route.ts
      complaints/route.ts     complaints/track/route.ts
      stats/route.ts
      admin/…                 # all role-guarded handlers
    sitemap.ts  robots.ts  layout.tsx  globals.css
  components/
    site/               # header, footer, section components
    members/  committee/  notices/  complaints/
    admin/              # tables, forms, dialogs, stat cards
    ui/                 # shadcn/ui (already present)
  lib/
    db.ts  auth.ts  rbac.ts  settings.ts  validation.ts  upload.ts
    activity.ts  utils.ts  bangla.ts   # bengali digits/date helpers
  middleware.ts
prisma/
  schema.prisma  seed.ts
public/uploads/
```

---

## 4. Complete Website Sitemap

### 4.1 Public Site

| URL | Page (Bengali) | Contents |
|---|---|---|
| `/` | হোম | Hero, dynamic stats, president/GS messages, committee preview, featured members, latest notices, mission & vision |
| `/about` | আমাদের সম্পর্কে | পরিচিতি, ইতিহাস, লক্ষ্য ও উদ্দেশ্য, কার্যক্রম, গঠনতন্ত্র (PDF), ভবিষ্যৎ পরিকল্পনা |
| `/committee` | কার্যনির্বাহী কমিটি | Current committee spotlight + cards; former committees archive |
| `/members` | সদস্য পরিচিতি | Search (name/business/ID), category filter, status filter, pagination |
| `/members/[code]` | সদস্য প্রোফাইল | Dedicated dignified profile page per member |
| `/notices` | নোটিশ বোর্ড | Category filter, search, pinned-first ordering, pagination |
| `/notices/[slug]` | নোটিশ বিস্তারিত | Full notice + attachments download |
| `/complaints` | অভিযোগ ও সহযোগিতা | Complaint submission form |
| `/complaints/track` | অভিযোগ ট্র্যাকিং | Status lookup by tracking ID + mobile number |
| 404 | পৃষ্ঠা খুঁজে পাওয়া যায়নি | Friendly Bengali error page |

Global chrome on every page: **Header** (logo, Bengali nav, contact info,
mobile drawer) and **Footer** (name, logo, address, phone, links, social,
copyright) — both fully driven by admin settings. Footer is sticky-bottom on
short pages and pushed naturally on long pages.

### 4.2 Admin Panel (`/admin`)

| URL | Purpose |
|---|---|
| `/admin/login` | Bengali login screen |
| `/admin` | Dashboard: 8 live stat cards + charts + recent activity |
| `/admin/homepage` | Homepage sections: enable/disable, reorder, edit content per section |
| `/admin/homepage/messages` | President & General Secretary messages |
| `/admin/about` | About sections CRUD, reorder, publish/unpublish, PDF |
| `/admin/committee` | Committees list (current + former) |
| `/admin/committee/positions` | Committee positions (ordered) |
| `/admin/committee/[id]` | Members of a committee: CRUD, photo, tenure, ordering, visibility |
| `/admin/members` | Member table: search/filter, status & feature toggles |
| `/admin/members/new` `/admin/members/[id]/edit` | Member form |
| `/admin/members/categories` | Business categories |
| `/admin/members/import` | CSV/Excel import with validation report |
| `/admin/notices` | Notice table with filters |
| `/admin/notices/new` `/admin/notices/[id]/edit` | Notice form (schedule, pin, attach) |
| `/admin/notices/categories` | Notice categories |
| `/admin/complaints` | Complaint table (filter by status) |
| `/admin/complaints/[id]` | Complaint detail: status workflow, notes, assignment, history |
| `/admin/media` | Media library grid (upload/delete/copy URL) |
| `/admin/settings` | General, contact, social, SEO settings (tabbed) |
| `/admin/users` | Admin users & roles (Super Admin only) |
| `/admin/logs` | Activity log viewer (Super Admin/Admin) |

---

## 5. Admin Panel Structure

### 5.1 Sidebar Organization (Bengali labels)

```
ড্যাশবোর্ড
└── সারসংক্ষেপ

ওয়েবসাইট ব্যবস্থাপনা
├── হোমপেজ সেকশন
├── সভাপতি ও সম্পাদকের বাণী
├── আমাদের সম্পর্কে
└── সেটিংস (সাধারণ / যোগাযোগ / সোশ্যাল / SEO)

কমিটি ব্যবস্থাপনা
├── বর্তমান কমিটি
├── পূর্ববর্তী কমিটি
└── পদের তালিকা

সদস্য ব্যবস্থাপনা
├── সকল সদস্য
├── নতুন সদস্য
├── সদস্য ক্যাটাগরি
└── ইমপোর্ট / এক্সপোর্ট

নোটিশ ব্যবস্থাপনা
├── সকল নোটিশ
├── নতুন নোটিশ
└── নোটিশ ক্যাটাগরি

অভিযোগ ব্যবস্থাপনা
├── সকল অভিযোগ
├── নতুন অভিযোগ
└── সমাধান হয়েছে

সিস্টেম
├── মিডিয়া লাইব্রেরি
├── ব্যবহারকারী ও ভূমিকা   (শুধু সুপার অ্যাডমিন)
└── কার্যক্রম লগ
```

### 5.2 Roles & Permission Matrix

| Capability | Super Admin | Admin | Editor | Committee Manager | Complaint Manager |
|---|:-:|:-:|:-:|:-:|:-:|
| Dashboard view | ✔ | ✔ | ✔ | ✔ | ✔ |
| Homepage sections & messages | ✔ | ✔ | ✔ | ✖ | ✖ |
| About pages & constitution | ✔ | ✔ | ✔ | ✖ | ✖ |
| Notices CRUD + categories | ✔ | ✔ | ✔ | ✖ | ✖ |
| Committees + positions | ✔ | ✔ | ✖ | ✔ | ✖ |
| Members + categories + import/export | ✔ | ✔ | ✖ | ✔ | ✖ |
| Complaints (status/notes/assign) | ✔ | ✔ | ✖ | ✖ | ✔ |
| Media library | ✔ | ✔ | ✔ | ✔ | ✔ |
| General/contact/social/SEO settings | ✔ | ✔ | ✖ | ✖ | ✖ |
| Admin users & roles | ✔ | ✖ | ✖ | ✖ | ✖ |
| Activity logs | ✔ | ✔ | ✖ | ✖ | ✖ |

Enforced **server-side** in every `/api/admin/*` handler via
`requireRole(handler, [ROLES])` — the UI hides disallowed items, but the API
never trusts the UI.

### 5.3 Admin UX Rules

- All labels, buttons, empty states and messages in **Bengali**.
- Destructive actions (delete, unpublish, user deactivation) always use a
  **confirmation dialog**.
- Every mutation gives a **toast** (সফল হয়েছে / সমস্যা হয়েছে).
- Tables: search, filters, pagination, row actions; long lists scroll inside
  `max-h` containers.
- Bengali digits (`১২৩`) in all displayed numbers and dates via `lib/bangla.ts`.

---

## 6. Database Design

### 6.1 ER Diagram

```mermaid
erDiagram
    USER ||--o{ ACTIVITY_LOG : writes
    USER ||--o{ COMPLAINT_STATUS_HISTORY : changes
    USER ||--o{ COMPLAINT : assignedTo
    COMMITTEE ||--o{ COMMITTEE_MEMBER : contains
    COMMITTEE_POSITION ||--o{ COMMITTEE_MEMBER : labels
    MEMBER ||--o{ COMMITTEE_MEMBER : "optional link"
    MEMBER_CATEGORY ||--o{ MEMBER : categorizes
    NOTICE_CATEGORY ||--o{ NOTICE : categorizes
    NOTICE ||--o{ NOTICE_ATTACHMENT : has
    COMPLAINT_CATEGORY ||--o{ COMPLAINT : categorizes
    COMPLAINT ||--o{ COMPLAINT_STATUS_HISTORY : tracks

    USER {
        int id PK
        string name
        string email UK
        string passwordHash
        string role "SUPER_ADMIN|ADMIN|EDITOR|COMMITTEE_MANAGER|COMPLAINT_MANAGER"
        bool isActive
        datetime lastLoginAt
    }
    SITE_SETTING {
        string key PK
        string value
        string group "branding|contact|social|seo|general"
        string type "text|textarea|image|number|bool"
        string labelBn
        int sortOrder
    }
    MEDIA {
        int id PK
        string filename
        string originalName
        string mimeType
        int size
        string folder
    }
    HOMEPAGE_SECTION {
        int id PK
        string key UK "hero|stats|president_message|gs_message|committee_preview|featured_members|notices_preview|mission_vision"
        string titleBn
        bool isEnabled
        int sortOrder
        json config
    }
    LEADER_MESSAGE {
        int id PK
        string position "PRESIDENT|GENERAL_SECRETARY"
        string name
        string photoPath
        string shortMessage
        string fullMessage
        bool isActive
    }
    ABOUT_SECTION {
        int id PK
        string slug UK "introduction|history|objectives|activities|constitution|future_plan"
        string titleBn
        string content
        string imagePath
        string pdfPath
        int sortOrder
        bool isPublished
    }
    COMMITTEE {
        int id PK
        string nameBn
        datetime tenureStart
        datetime tenureEnd
        bool isCurrent
        int sortOrder
    }
    COMMITTEE_POSITION {
        int id PK
        string titleBn
        int sortOrder
    }
    COMMITTEE_MEMBER {
        int id PK
        int committeeId FK
        int positionId FK
        int memberId FK "nullable"
        string name
        string photoPath
        string businessName
        string bio
        string phone
        bool showPhone
        bool showProfile
        int sortOrder
    }
    MEMBER_CATEGORY {
        int id PK
        string nameBn UK
        int sortOrder
    }
    MEMBER {
        int id PK
        string memberCode UK "FABSS-0001"
        string name
        string businessName
        string businessType
        int categoryId FK
        string businessAddress
        string phone
        string whatsapp
        string description
        string photoPath
        string businessPhotoPath
        string status "ACTIVE|INACTIVE"
        bool isFeatured
        bool showPhone
        bool showWhatsapp
        bool showAddress
    }
    NOTICE_CATEGORY {
        int id PK
        string nameBn UK
        int sortOrder
    }
    NOTICE {
        int id PK
        string titleBn
        string slug UK
        int categoryId FK
        string excerpt
        string content
        string status "DRAFT|PUBLISHED|ARCHIVED"
        bool isPinned
        bool isImportant
        datetime publishAt
        int views
    }
    NOTICE_ATTACHMENT {
        int id PK
        int noticeId FK
        string filePath
        string originalName
        string mimeType
        int size
    }
    COMPLAINT_CATEGORY {
        int id PK
        string nameBn UK
        int sortOrder
    }
    COMPLAINT {
        int id PK
        string trackingId UK "FABSS-C-YYYY-NNNN"
        string name
        string phone
        string businessName
        int categoryId FK
        string description
        string status "NEW|UNDER_REVIEW|IN_PROGRESS|RESOLVED|CLOSED"
        int assignedToId FK
        string resolutionNote
        string adminNotes
    }
    COMPLAINT_STATUS_HISTORY {
        int id PK
        int complaintId FK
        string fromStatus
        string toStatus
        string note
        int changedById FK
    }
    ACTIVITY_LOG {
        int id PK
        int userId FK
        string action
        string entityType
        int entityId
        string description
        string ipAddress
    }
```

### 6.2 Table Notes & Rules

1. **Committee history is never auto-deleted.** When a committee ends,
   `isCurrent=false`; records remain browsable under "পূর্ববর্তী কমিটি".
2. **Complaint privacy:** complaints are never exposed publicly except through
   the tracking endpoint, which requires **both** `trackingId` and the exact
   `phone` used at submission, and returns only status + timeline.
3. **`COMPLAINT_STATUS_HISTORY` is append-only** — no edits, no deletes.
4. **Member codes** (`FABSS-0001`) are auto-generated server-side and unique.
5. **Tracking IDs** (`FABSS-C-2025-0007`) are generated server-side per year.
6. **Soft visibility flags** on members (`showPhone/showWhatsapp/showAddress`)
   control what the public profile renders, regardless of stored data.
7. All content tables carry `createdAt/updatedAt`; list queries use
   **indexes**: `member(status, categoryId, name, memberCode)`,
   `notice(status, publishAt, isPinned)`,
   `complaint(status, createdAt, phone)`, `notice(slug)`, `member(memberCode)`.
8. `HOMEPAGE_SECTION.config` (JSON) holds section-specific editable fields
   (hero heading, hero image path, stats override values, mission/vision items)
   so each homepage block is fully admin-editable without schema churn.

---

## 7. Frontend Design Concept

### 7.1 Color System (Tailwind CSS variables)

| Token | Light | Dark | Usage |
|---|---|---|---|
| `--primary` | Deep Forest Green `#1B4332` | `#2D6A4F` | Header, buttons, footer, accents of authority |
| `--primary-foreground` | Cream white `#FDFBF7` | `#FDFBF7` | Text on green |
| `--accent` | Warm Gold `#C9A227` | `#E3C04B` | CTAs, ornaments, active states, section markers |
| `--background` | Light Cream `#FAF7F0` | `#141210` | Page background |
| `--card` | White `#FFFFFF` | `#1E1B17` | Cards, panels |
| `--foreground` | Ink `#1C1917` | `#EDE7DC` | Body text |
| `--muted` | `#57534E` | `#A8A29E` | Secondary text |

Rules: **no blue/indigo**, max one accent (gold) on green, gradients limited to
subtle green-to-deep-green on hero.

### 7.2 Typography

- **Headings:** `Noto Serif Bengali` (600/700) — premium, formal.
- **Body/UI:** `Hind Siliguri` (400/500/600/700) — highly readable.
- Base body size **17px** (desktop) / **16px** (mobile), `line-height: 1.8`.
- Loaded with `next/font` (self-hosted at build, zero layout shift), with
  `font-display: swap` and Bengali subset.
- Minimum interactive text 16px; nothing below 14px anywhere.

### 7.3 Signature Components (`src/components/site/`)

| Component | Behavior |
|---|---|
| `<SiteHeader>` | Sticky, green background; logo + name; nav with active state; phone chip; mobile Sheet drawer with 44px+ targets |
| `<SiteFooter>` | Green footer, 4-column desktop / stacked mobile, sticky-bottom via `mt-auto` |
| `<Reveal>` | IntersectionObserver fade/slide-in, fires once, honors `prefers-reduced-motion` |
| `<StatCounter>` | Animated Bengali-digit counter when scrolled into view |
| `<SectionHeading>` | Bengali title + gold ornament underline + optional subtitle |
| `<MemberCard>` | Uniform dignified card: photo, name, business, category chip, view profile |
| `<CommitteeCard>` | Photo, name, designation (gold badge), business, optional phone |
| `<NoticeCard>` | Category chip, date (Bengali digits), pinned/important badges, excerpt |
| `<EmptyState>` | Friendly Bengali "কোনো তথ্য পাওয়া যায়নি" with icon |
| `<BengaliDate>` | Gregorian dates rendered in Bengali digits + month names |

### 7.4 Motion Rules

- Scroll reveal ≤ 500ms, `translate-y-4 → 0` + opacity.
- Hover: card lift `-translate-y-1` + shadow, 200ms.
- Counters: 1.2s ease-out, respects reduced motion (renders final value).
- **No heavy animation libraries;** CSS transitions + a tiny observer hook.
  (framer-motion available only if a specific need arises.)

### 7.5 Responsive Rules

- Mobile-first; breakpoints `sm 640 / md 768 / lg 1024 / xl 1280`.
- All touch targets ≥ 44px; nav drawer with large tap rows.
- No horizontal overflow at 320px width.
- Card grids: 1 col mobile → 2 col `sm` → 3–4 col `lg`.
- Images: `next/image`, responsive sizes, lazy below the fold, WebP output.

---

## 8. API Endpoint Map

### 8.1 Public API

| Method & Path | Purpose |
|---|---|
| `GET /api/members` | Directory listing: `?q=&category=&status=&page=` (paginated) |
| `GET /api/members/[code]` | Member profile (visibility-filtered fields) |
| `GET /api/notices` | Notice listing: `?q=&category=&page=` |
| `GET /api/notices/[slug]` | Notice detail + attachments (+1 view) |
| `POST /api/complaints` | Submit complaint (rate-limited, validated) |
| `POST /api/complaints/track` | Track: `trackingId` + `phone` → status + timeline |
| `GET /api/stats` | Public homepage counters (members, committee, founded year) |

### 8.2 Admin API (all under session + role guard, activity-logged)

| Method & Path | Roles |
|---|---|
| `POST /api/admin/login` · `POST /api/admin/logout` · `GET /api/admin/me` | public / session |
| `GET/PATCH /api/admin/homepage-sections` · `/[id]` (toggle, reorder, config) | Editor+ |
| `GET/PATCH /api/admin/leader-messages` | Editor+ |
| `GET/POST/PATCH/DELETE /api/admin/about-sections` + `/reorder` | Editor+ |
| `GET/POST/PATCH/DELETE /api/admin/committees` | Committee Mgr+ |
| `GET/POST/PATCH/DELETE /api/admin/committee-positions` | Committee Mgr+ |
| `GET/POST/PATCH/DELETE /api/admin/committee-members` + `/reorder` | Committee Mgr+ |
| `GET/POST/PATCH/DELETE /api/admin/members` | Committee Mgr+ |
| `POST /api/admin/members/import` · `GET /api/admin/members/export` | Committee Mgr+ |
| `GET/POST/PATCH/DELETE /api/admin/member-categories` | Committee Mgr+ |
| `GET/POST/PATCH/DELETE /api/admin/notices` + `/publish` `/pin` | Editor+ |
| `GET/POST/PATCH/DELETE /api/admin/notice-categories` | Editor+ |
| `GET /api/admin/complaints` · `GET /[id]` · `PATCH /[id]` (status/notes/assign) | Complaint Mgr+ |
| `GET/PATCH /api/admin/settings/[group]` | Admin+ (users: Super Admin) |
| `GET/POST/PATCH/DELETE /api/admin/users` | Super Admin |
| `GET /api/admin/activity-logs` | Admin+ |
| `POST /api/admin/upload` · `GET /api/admin/media` · `DELETE /api/admin/media/[id]` | Editor+ |

Validation: every endpoint validates input with a Zod schema from
`src/lib/validation.ts`; failures return Bengali error messages.

---

## 9. Security Plan

| Area | Implementation |
|---|---|
| Passwords | bcrypt (10 rounds), minimum 8 chars, never logged |
| Sessions | JWT (HS256, `jose`), httpOnly + SameSite=Lax + Secure cookie, 8h expiry, server-side re-check of user active flag |
| Authorization | Role enum + `requireRole()` guard in **every** admin handler; middleware blocks unauthenticated `/admin/*` and `/api/admin/*` |
| CSRF | Cookie SameSite=Lax + same-origin check on mutating API routes |
| Rate limiting | In-memory limiter: login (5/15min/IP), complaint submit (3/hour/IP), tracking (10/hour/IP), upload (20/hour/session) |
| File uploads | Extension + MIME + magic-byte check; images ≤ 2MB (jpg/png/webp), PDF ≤ 5MB; randomized filenames; never execute; served from dedicated uploads dir |
| XSS | Rich text rendered through sanitizer; React escaping everywhere else |
| SQL injection | Prisma parameterized queries only — no raw SQL with interpolation |
| Secrets | `.env` untracked; JWT secret from env with strong default rotation note |
| Audit | `activity_logs` record login, content changes, status changes, user management — with IP |
| Transport | HTTPS enforced by deployment gateway; secure cookies in production |

Complaint data (name, phone, business, description) is **never** included in
public responses or logs meant for display.

---

## 10. SEO & Performance Plan

| Item | Approach |
|---|---|
| Metadata | Per-page `generateMetadata()` — editable title/description templates from SEO settings |
| Open Graph | `og:title`, `og:description`, `og:image` (association logo/hero), `og:locale=bn_BD` |
| Sitemap | `app/sitemap.ts` generating URLs for all public pages, published notices, active members |
| Robots | `app/robots.ts` — allow public, disallow `/admin`, `/api` |
| Canonical | `alternates.canonical` on every public page |
| Structured data | JSON-LD `Organization` (+ `NGO`/cooperative type) on home |
| URLs | Clean ASCII slugs for notices (`/notices/[slug]`), member codes (`/members/FABSS-0001`) |
| Fonts | `next/font` self-hosted, swapped, subset — no render-blocking Google request |
| Images | `next/image` + `sharp`: WebP, responsive `sizes`, lazy loading below fold |
| DB | Indexed columns per §6.2; pagination everywhere (default 12–24/page) |
| Caching | `revalidate` on public pages; settings memory cache; static assets immutable headers |
| Budget | Homepage ≤ ~180KB transfer first view on 4G; Lighthouse mobile target ≥ 90 |

---

## 11. Session-Based Development Roadmap

Each session lists: goal → prerequisites → detailed tasks → files →
acceptance criteria → verification → commit message. Sessions are executed
in order unless marked parallel (a/b).

---

### S0 — Project Charter & Repository Setup *(Task ID: S0)* — ✅ this session

- Write this master plan.
- Repo hygiene: untrack `.env`, ignore `db/*.db*`, `.zscripts/`, uploads,
  logs.
- Commit scaffold + plan; push to `main`.

**Done when:** this file is visible on GitHub at `main`.

---

### S1 — Design System & Site Shell *(Task ID: S1)*

**Goal:** the visual foundation and global chrome, so every later page drops
into a finished frame.

Tasks:
1. `globals.css`: define the full token palette (§7.1) as CSS variables for
   light + dark; base body cream background; Bengali font classes; custom
   scrollbar; selection color; reduced-motion media query.
2. Fonts via `next/font`: Hind Siliguri (body), Noto Serif Bengali
   (headings) — wired into `layout.tsx` with CSS variables.
3. `lib/bangla.ts`: `toBn(number|string)` digit conversion, Bengali month
   names, date formatter.
4. Site components: `SiteHeader` (sticky green, logo placeholder mark, Bengali
   nav: হোম, আমাদের সম্পর্কে, কার্যনির্বাহী কমিটি, সদস্য পরিচিতি, নোটিশ বোর্ড,
   অভিযোগ ও সহযোগিতা; active link underline in gold; mobile Sheet drawer),
   `SiteFooter` (green, contact block from settings fallback, links, social
   icons, copyright), `Reveal`, `SectionHeading`, `StatCounter`,
   `EmptyState`, `PageHero` (inner-page title band).
5. Root layout: `min-h-screen flex flex-col` shell, header/main/`mt-auto`
   footer, `metadataBase`, default Bengali metadata (`lang="bn"`).
6. Generate brand imagery with the image-generation skill: logo mark (fruit +
   green/gold emblem), hero image (fruit market), default member placeholder.
   Store under `public/images/`.
7. Build a temporary home page demonstrating header/footer/reveal/counter so
   the shell is browser-verified (will be replaced by S5/S6 real home).

Acceptance:
- Header/footer/hero render on mobile 360px and desktop 1440px; footer sticks
  to bottom on short pages; drawer opens/closes; no console errors;
  `bun run lint` clean.

Commit: `feat(design-system): tokens, bengali fonts, header/footer shell and motion primitives`

---

### S2 — Database & Auth Foundation *(Task ID: S2-a schema, S2-b auth — sequential)*

**Goal:** the full data layer and the security core everything else builds on.

Tasks (S2-a):
1. `prisma/schema.prisma`: all 17 models from §6 with relations, enums,
   indexes, `@@map` naming.
2. `bun run db:push`; verify tables.
3. `prisma/seed.ts`: site settings defaults (branding, contact, social, SEO),
   6 notice categories, 6 complaint categories, 6 business categories, 10
   committee positions (সভাপতি → কার্যনির্বাহী সদস্য), 8 homepage sections
   (disabled-friendly defaults), Super Admin user, **clearly-labeled sample
   content** (1 sample committee, 3 sample members named "নমুনা সদস্য…", 2
   sample notices, about sections with "[প্রকৃত তথ্য প্রশাসক কর্তৃক যোগ করা
   হবে]" placeholders).

Tasks (S2-b):
4. `lib/auth.ts`: bcrypt hash/verify, JWT sign/verify (`jose`), cookie
   helpers, `getSession()`, `requireRole()` RBAC guard implementing §5.2.
5. `middleware.ts`: protect `/admin/**` (redirect to login) and
   `/api/admin/**` (401/403 JSON).
6. `lib/activity.ts`: `logActivity(userId, action, entity, id, meta, ip)`.
7. `lib/upload.ts` + `POST /api/admin/upload`: validation, storage, `media`
   record.
8. `lib/settings.ts`: cached settings getter with invalidation.

Acceptance:
- Seed runs clean; `npx prisma studio` shows all tables; unauthenticated
  `/admin` redirects to login; upload endpoint rejects bad files with Bengali
  errors; activity rows written on test calls.

Commit: `feat(core): full prisma schema, seed data, jwt auth, rbac middleware, uploads, settings cache`

---

### S3 — Admin Shell, Dashboard & Users *(Task ID: S3)*

**Goal:** a fully working, role-aware admin skeleton with real dashboard
numbers.

Tasks:
1. `/admin/login`: Bengali form (email + password), rate-limited API, error
   states, redirects by role.
2. `admin/layout.tsx`: collapsible Bengali sidebar (§5.1) filtered by role,
   topbar (user name, role badge, logout), content area.
3. Dashboard: 8 stat cards (total/active/inactive members, committee members,
   published notices, new/pending/resolved complaints) + simple recharts bar
   (complaints by status) + recent activity list — all real queries.
4. `/admin/users`: list, create, edit, activate/deactivate, role assignment
   (Super Admin only), with confirmations.
5. `/admin/logs`: paginated activity viewer with filters.

Acceptance:
- Login works; wrong password shows Bengali error; role X cannot open role Y
  pages (UI hides **and** API 403s); dashboard numbers match seeded data;
  logging captures login/user actions.

Commit: `feat(admin): bengali admin shell, role-aware sidebar, live dashboard, user & log management`

---

### S4 — Settings & Media Library *(Task ID: S4)*

**Goal:** association branding and contact info fully admin-controlled.

Tasks:
1. `/admin/settings` tabbed forms: সাধারণ (site name bn/en, short name,
   established year, address), যোগাযোগ (phone, WhatsApp, email), সোশ্যাল
   (Facebook/YouTube/WhatsApp links), SEO (default title/description, OG
   image), ব্র্যান্ডিং (logo upload, footer text).
2. Settings service feeds header/footer/metadata on public pages.
3. `/admin/media`: grid gallery, upload, delete (with confirm), copy URL,
   used-by safety note.
4. Header/footer now render logo, name, phone, socials from settings.

Acceptance:
- Change site name/phone/logo in admin → visible on public pages after
  revalidate; media upload/delete works; forms show Bengali validation errors.

Commit: `feat(settings): dynamic branding, contact, social, seo settings and media library`

---

### S5 — Homepage Engine I: Hero, Stats, Section Control *(Task ID: S5)*

**Goal:** homepage becomes DB-driven with section management.

Tasks:
1. `/admin/homepage`: list sections with drag-reorder (dnd-kit), enable
   toggles, per-section config editor (hero heading/subtitle/image, stats
   labels, mission values list…).
2. Public home part 1: hero (green gradient, gold CTA, generated market
   imagery, reveal animation), stats band with animated counters (registered
   members, committee size, established year, location) from DB/settings,
   association overview strip.
3. Section renderer honoring `isEnabled` + `sortOrder`.

Acceptance:
- Toggling a section off hides it publicly; reorder persists; counters show
  live DB numbers in Bengali digits.

Commit: `feat(home): db-driven homepage engine with hero, animated stats and section control`

---

### S6 — Homepage Engine II: Messages, Values, Previews *(Task ID: S6)*

**Goal:** complete home page.

Tasks:
1. `/admin/homepage/messages`: president & GS message editor (photo, short +
   full text, active toggle).
2. Public home part 2: president/GS message cards with read-more dialog;
   mission & vision values grid (ঐক্য, সহযোগিতা, অধিকার, সম্মান, স্বচ্ছতা,
   উন্নয়ন); committee preview (top positions, "সকল সদস্য দেখুন" →
   `/committee`); featured members row; latest notices (3, with dates);
   final CTA band.
3. Performance pass: revalidate tuning, image sizes.

Acceptance:
- Full home assembled in admin-defined order; every CTA navigates correctly;
  disabled sections disappear; mobile layout verified.

Commit: `feat(home): president & gs messages, values grid, committee/members/notices previews`

---

### S7 — About Module *(Task ID: S7)*

**Goal:** complete editable association information pages.

Tasks:
1. `/admin/about`: section CRUD (পরিচিতি, ইতিহাস, লক্ষ্য ও উদ্দেশ্য,
   কার্যক্রম, গঠনতন্ত্র, ভবিষ্যৎ পরিকল্পনা), MDXEditor rich Bengali text,
   image + PDF upload, reorder, publish toggles.
2. Public `/about`: anchor sub-nav, published sections rendered with
   typography, constitution PDF download button.
3. Rich-text sanitizer for stored HTML/MDX.

Acceptance:
- Admin edits a section → appears publicly with formatting; unpublish hides
  it; PDF downloads; reorder reflected.

Commit: `feat(about): editable about sections with rich text, pdf constitution and publishing`

---

### S8 — Executive Committee Module *(Task ID: S8-a admin, S8-b public — parallel after S8-a data layer)*

**Goal:** the visually impressive, respectful committee directory.

Tasks (S8-a):
1. `/admin/committee`: committees CRUD (name, tenure dates, isCurrent,
   ordering), "শেষ কমিটি হিসেবে সংরক্ষণ" flow (archive, never delete).
2. Positions manager (ordered list).
3. Committee members CRUD: photo upload, name, position, business, bio,
   phone + show toggle, showProfile toggle, drag ordering, link to member
   record (optional).

Tasks (S8-b):
4. Public `/committee`: president & general secretary spotlight profiles;
   remaining members in elegant responsive cards grouped by position order;
   gold designation badges; former committees archive (selectable list).
5. Bio read-more dialog; contact chip only when `showPhone`.

Acceptance:
- Create committee + members → public page reflects exactly; hide a profile →
  gone publicly; archive committee → moves to former list; layout premium on
  mobile.

Commit: `feat(committee): committee management with elegant public directory and history archive`

---

### S9 — Member Directory: Admin *(Task ID: S9)*

**Goal:** the heart of the site, fully manageable.

Tasks:
1. `/admin/members`: rich table (search name/business/code, category filter,
   status filter, pagination), row actions.
2. Member form: auto member code (FABSS-####), name, business name/type,
   category, address, phone/WhatsApp, description, personal + business photo,
   status, featured, visibility toggles.
3. Categories manager.
4. CSV/XLSX import: template download, upload, column mapping, validation
   report (row-level Bengali errors), dry-run then commit.
5. Excel/CSV export of current filter.

Acceptance:
- Create/edit/deactivate/feature members; import 20-row sample CSV with
  mixed valid/invalid rows → correct report; export matches data.

Commit: `feat(members): member management with categories, import/export and visibility controls`

---

### S10 — Member Directory: Public *(Task ID: S10)*

**Goal:** dignified public directory + profiles.

Tasks:
1. `/members`: hero band, search bar (name/business/ID), category chips,
   pagination (URL params), responsive uniform cards, result count in Bengali
   digits, EmptyState.
2. `/members/[code]`: profile page — photos, ID badge, business details,
   description, contact + WhatsApp buttons (subject to visibility flags),
   "সকল সদস্য" back link, JSON-LD per member.
3. SEO metadata per member page.

Acceptance:
- Search/filter/pagination live; inactive members hidden publicly; hidden
  fields never rendered; profile feels premium and equal across members.

Commit: `feat(members-public): searchable directory and dignified member profile pages`

---

### S11 — Notice Board *(Task ID: S11-a admin, S11-b public — parallel after schema)*

**Goal:** professional digital notice board.

Tasks (S11-a):
1. Notice categories manager.
2. Notices CRUD: rich content, category, excerpt, PDF/image attachments
   (multi), `publishAt` scheduling, pin/important toggles, draft → published →
   archived workflow.
3. Scheduled publisher: revalidate-gated query only returns `status=PUBLISHED
   AND publishAt <= now()`.

Tasks (S11-b):
4. Public `/notices`: pinned-first ordering, category filter, search,
   pagination, important badges, Bengali dates.
5. `/notices/[slug]`: full notice, attachment downloads, view counter,
   related notices.

Acceptance:
- Draft invisible publicly; scheduled notice appears exactly after
  `publishAt`; pinned floats first; downloads work; admin archive keeps
  records.

Commit: `feat(notices): scheduled, categorised notice board with attachments and public listing`

---

### S12 — Complaint & Support Center *(Task ID: S12-a public, S12-b admin — parallel after schema)*

**Goal:** simple, private, trustworthy complaint system.

Tasks (S12-a):
1. `/complaints`: Bengali text-only form (নাম, মোবাইল, প্রতিষ্ঠান optional,
   ধরন select, বিবরণ — no file uploads by design), zod validation, rate
   limit, success screen showing **tracking ID** prominently with copy button.
2. `/complaints/track`: tracking ID + mobile → status card + history
   timeline (Bengali statuses), privacy-safe responses only.

Tasks (S12-b):
3. `/admin/complaints`: table with status/category/date filters, counts.
4. Complaint detail: full submission, status workflow buttons (নতুন →
   পর্যালোচনাধীন → ব্যবস্থা গ্রহণ করা হচ্ছে → সমাধান হয়েছে → বন্ধ), internal
   notes, resolution note, assignment to admin user, immutable history
   timeline.
5. (Removed by decision — the complaint system is text-only; attachments
   were removed and the column dropped from the schema.)

Acceptance:
- Submit → get ID → track with correct phone works; wrong phone rejected;
  admin status change reflects in tracking; history append-only; complaint
  content never publicly listable.

Commit: `feat(complaints): private complaint center with tracking id, status workflow and history`

---

### S13 — SEO, Performance & Imagery *(Task ID: S13)*

**Goal:** search-ready and fast.

Tasks:
1. `generateMetadata` on all public pages from SEO settings; OG tags +
   images; canonical; `og:locale=bn_BD`.
2. `sitemap.ts` (pages + notices + members), `robots.ts`.
3. JSON-LD Organization on home.
4. Image pass: generated placeholder portraits for sample members, optimized
   sizes, lazy loading audit.
5. Loading skeletons for directory/notices; 404 page; error boundary page.
6. Lighthouse mobile audit; fix top offenders.

Acceptance:
- View-source shows correct meta/OG/canonical on each page; sitemap validates;
  robots blocks admin; Lighthouse mobile ≥ 90 perf / ≥ 95 a11y on home.

Commit: `feat(seo): metadata, og, sitemap, robots, json-ld, skeletons and performance tuning`

---

### S14 — Security Hardening & UX Polish *(Task ID: S14)*

**Goal:** production-grade safety and delight.

Tasks:
1. Rate limiters verified (login/complaints/track/upload) with Bengali
   throttle messages.
2. Sanitization audit for all rich-text sinks; upload magic-byte tests.
3. RBAC negative tests per role against every endpoint group.
4. Confirmation dialogs on every destructive action; toast audit; empty
   states everywhere; focus-visible rings; aria-labels on icon buttons;
   keyboard nav pass.
5. Mobile audit at 320/360/414px: no overflow, 44px targets, safe-area
   footer padding.
6. Bengali digit/date consistency sweep.

Acceptance:
- Role matrix §5.2 enforced server-side (verified with real requests); no
  ungated mutation; a11y checklist green; zero horizontal overflow.

Commit: `chore(security): rate limits, sanitization, rbac verification and accessibility polish`

---

### S15 — End-to-End Verification, Docs & Launch *(Task ID: S15)*

**Goal:** ship with proof.

Tasks:
1. **Agent-browser full pass** of every golden path: home render + counters,
   directory search → profile, committee view, notice detail + download,
   complaint submit → track → admin status change → re-track, admin login for
   each role, settings change reflected publicly.
2. Fix everything found; re-verify loop until clean.
3. Documentation:
   - `README.md` — project overview, stack note, local run steps.
   - `docs/INSTALLATION.md` — setup, env, db push, seed.
   - `docs/ADMIN_GUIDE_BN.md` — Bengali admin manual (every panel explained,
     screenshot-ready).
   - `docs/DEPLOYMENT.md` — production deploy, SSL, cache, env.
   - `docs/BACKUP.md` — SQLite file backup strategy + restore drill.
4. Reset seed policy decision: production seed = structure + admin user only.
5. Tag `v1.0.0`, final push.

Acceptance:
- Every documented path browser-verified working; docs complete; tag pushed.

Commit: `docs: launch documentation and end-to-end verified v1.0.0`

---

## 12. Global Definition of Done (every session)

- [ ] `bun run lint` clean
- [ ] Dev server runs with no errors in `dev.log`
- [ ] Feature verified in browser (agent-browser) — golden path clicked, not assumed
- [ ] Mobile (360px) and desktop (1440px) layouts checked
- [ ] Sticky footer behavior correct on new pages
- [ ] Bengali text/digits/dates consistent
- [ ] New API endpoints role-guarded + zod-validated + activity-logged where mutating
- [ ] No hardcoded content that §10 of the brief requires admin-editable
- [ ] Conventional commit pushed to `main`

---

## 13. Sample Data Policy

- Seeds create **structure** (categories, positions, settings) and a
  **Super Admin** account.
- Demo content (members, committee persons, notices) uses explicit "নমুনা"
  labels and placeholder images, exists **only** so the UI can be verified,
  and is documented for one-pass replacement by the administrator.
- **No real-sounding person names, no invented history, no fabricated
  achievements** — ever.

---

## 14. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| SQLite growth with many uploads | Files on disk, DB only stores metadata; datasource swappable to MySQL via Prisma |
| Bengali font flash | `next/font` self-hosted with swap + size adjust |
| Admin complexity for non-technical users | Bengali-first UI, max 2 levels of sidebar, confirm dialogs, guide doc in Bengali |
| Complaint spam | Rate limiting + simple validation + status workflow |
| Member data sensitivity | Visibility flags + no sensitive fields in schema |
| Single-port sandbox (websocket/upload limits) | Standard multipart uploads through same origin; no extra services needed for v1 |

---

## 15. Final Deliverables Map

| Deliverable | Where |
|---|---|
| Public website (6 modules) | `src/app/(public)` |
| Admin panel | `src/app/admin` + `/api/admin` |
| Database schema + seed | `prisma/` |
| Security layer | `middleware.ts`, `lib/auth.ts`, `lib/rbac.ts` |
| Design system | `globals.css`, `components/site`, `lib/bangla.ts` |
| SEO | `sitemap.ts`, `robots.ts`, metadata |
| Docs (install/admin/deploy/backup) | `README.md`, `docs/` |
| Verified v1.0.0 | tag on `main` |

---

*This plan is the contract for the build. Any scope change gets appended as a
new numbered session, never silently absorbed.*
