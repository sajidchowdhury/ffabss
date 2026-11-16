# Installation — FABSS

Prerequisites, environment, database and seeding instructions.

## 1. Prerequisites

| Requirement | Version |
|---|---|
| Bun | ≥ 1.1 (runtime + script runner) |
| Node.js | ≥ 20 (Bun also works; Next 16 needs modern Node/Bun) |
| OS | Linux/macOS/Windows (paths below use POSIX) |

No external database server is needed — the app uses **SQLite** through
Prisma.

## 2. Get the code + install

```bash
git clone https://github.com/sajidchowdhury/ffabss.git fabss
cd fabss
bun install
```

## 3. Environment variables

Create `.env` in the project root:

```dotenv
# SQLite database file (directory must exist)
DATABASE_URL=file:/absolute/path/to/project/db/custom.db

# Public site URL — used for canonical/OG/sitemap/robots/JSON-LD
NEXT_PUBLIC_SITE_URL=https://your-domain.org.bd

# Seed-time admin credentials (used only while seeding)
SEED_ADMIN_EMAIL=admin@your-domain.org.bd
SEED_ADMIN_PASSWORD=change-me-to-a-long-secret
```

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | `file:` URL to the SQLite file |
| `NEXT_PUBLIC_SITE_URL` | recommended | Falls back to `http://localhost:3000`; **must** be the real domain in production for correct SEO output |
| `SEED_ADMIN_EMAIL` | no | Default `admin@fabss.org.bd` |
| `SEED_ADMIN_PASSWORD` | recommended | Default `Fabss@2025` (development only!) |

## 4. Database

```bash
# Create/refresh the schema from prisma/schema.prisma
bun run db:push

# (Optional) regenerate the Prisma client after schema edits
bun run db:generate
```

The SQLite file lives wherever `DATABASE_URL` points (default `db/custom.db`).

## 5. Seeding

### Development / demo — structure + sample data

```bash
bun run db:seed
```

Creates:

- Site settings (17 keys), homepage section engine rows, categories
  (member/notice/complaint), committee positions — **structure**
- Super admin user
- নমুনা sample data: 3 members, sample committee (+former archive), 6 notices
  (published/draft/scheduled/important/archived), 4 complaints with status
  history, unpublished About placeholders — all clearly labeled **নমুনা**,
  all fictional

Seed is **idempotent** (upserts) — safe to re-run.

### Production — structure + admin only (no sample data)

```bash
bun prisma/seed.ts --production
# or: SEED_PRODUCTION=1 bun prisma/seed.ts
```

Skips every sample block; leaves the admin panel empty and ready for real
data entry. Seeding in production should happen **once**, before first launch:

```bash
SEED_ADMIN_EMAIL=... SEED_ADMIN_PASSWORD=... bun prisma/seed.ts --production
```

## 6. Run

```bash
bun run dev      # development server on http://localhost:3000 (logs to dev.log)
bun run lint     # ESLint
```

## 7. First login

1. Open `/admin/login`
2. Sign in with the seeded admin email/password
3. **Change the default password immediately** — প্রশাসক ব্যবস্থাপনা →
   প্রোফাইল/পাসওয়ার্ড (or Users panel)

## 8. Troubleshooting

| Symptom | Fix |
|---|---|
| `prisma:query SELECT 1` errors / empty pages | Check `DATABASE_URL` path exists; run `bun run db:push` |
| Login says wrong password after re-seed | Seeding only sets the password when the user is created; delete the row and re-seed, or set it via another super admin |
| Rate-limited (429) during dev testing | Buckets are in-memory; restart the dev server to clear |
| Sitemap/canonical shows localhost | Set `NEXT_PUBLIC_SITE_URL` and restart |
