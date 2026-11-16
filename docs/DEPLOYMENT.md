# Deployment — FABSS

Production deployment guide for a single-node VPS (the standard setup for this
project).

## 1. Architecture

```
Browser ── HTTPS (443) ── reverse proxy (Caddy/Nginx, SSL)
                              └── Next.js standalone server (127.0.0.1:3000)
                                      └── SQLite file (db/custom.db)
```

Single-node SQLite keeps operations simple; the app's caching layers (settings
memory cache, in-memory rate limiter) assume **one process** — do not scale
horizontally without moving those to a shared store.

## 2. Build

```bash
bun install
bun run db:push          # apply schema (idempotent)
bun run build            # next build (standalone output) + static/public copy
```

The `build` script produces `.next/standalone/` with `public` and static
assets copied in — a self-contained server bundle.

## 3. Environment (production)

`.env` beside the project root (loaded by the standalone server):

```dotenv
DATABASE_URL=file:/srv/fabss/db/custom.db
NEXT_PUBLIC_SITE_URL=https://fabss.example.org
NODE_ENV=production
```

Notes:

- `NEXT_PUBLIC_SITE_URL` must be the **real, public** URL — it drives
  canonical tags, Open Graph URLs, `sitemap.xml` and `robots.txt`.
- `NODE_ENV=production` disables Next.js dev-only behavior.

## 4. One-time production seed

```bash
SEED_ADMIN_EMAIL=admin@your-domain.org.bd \
SEED_ADMIN_PASSWORD=<long-secret> \
bun prisma/seed.ts --production
```

This creates **structure + super admin only** (no নমুনা sample data). If the
database was ever seeded with samples in a staging environment, either point
production at a fresh DB file or delete the sample rows from the admin panel
before launch.

## 5. Process management

Example systemd unit (`/etc/systemd/system/fabss.service`):

```ini
[Unit]
Description=FABSS website
After=network.target

[Service]
WorkingDirectory=/srv/fabss
EnvironmentFile=/srv/fabss/.env
ExecStart=/usr/local/bin/bun .next/standalone/server.js
Restart=always
RestartSec=3
User=fabss

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now fabss
```

## 6. Reverse proxy + SSL

### Caddy (automatic HTTPS — recommended)

`Caddyfile`:

```caddy
fabss.example.org {
    encode gzip
    reverse_proxy 127.0.0.1:3000
}
```

Caddy obtains and renews Let's Encrypt certificates automatically.

### Nginx alternative

```nginx
server {
    listen 443 ssl http2;
    server_name fabss.example.org;
    ssl_certificate     /etc/letsencrypt/live/fabss.example.org/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/fabss.example.org/privkey.pem;

    gzip on;
    gzip_types text/plain text/css application/javascript application/json image/svg+xml;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Issue certificates with certbot; reload nginx after renewal.

## 7. Caching & static assets

- `public/uploads/` and `/_next/static/` are served with long-lived cache
  headers by Next; the proxy can add `Cache-Control` for them if desired:

```caddy
header /uploads/* Cache-Control "public, max-age=604800"
header /_next/static/* Cache-Control "public, max-age=31536000, immutable"
```

- Dynamic pages are rendered per-request (admin edits reflect instantly).
- Settings use an in-process memory cache; the admin panel invalidates it on
  every save.

## 8. SEO surface

- `https://<domain>/sitemap.xml` — static routes + published notices + active
  members (regenerated per request)
- `https://<domain>/robots.txt` — allows the public site, blocks `/admin`,
  `/api/`, `/uploads/`
- Submit the sitemap in Google Search Console after launch.

## 9. Security checklist (pre-launch)

- [ ] `SEED_ADMIN_PASSWORD` was a strong secret and the password is changed
      after first login
- [ ] `NEXT_PUBLIC_SITE_URL` points to the real domain (https)
- [ ] Only the ports 80/443 are public; the Node server listens on localhost
- [ ] Regular backups configured (see `docs/BACKUP.md`)
- [ ] Rate limits verified: login 5/15min, complaints 3/hour, track 10/hour,
      upload 20/hour (in-memory — one process)
- [ ] All admin users have distinct accounts (no shared credentials)

## 10. Updating the app

```bash
cd /srv/fabss
git fetch origin && git checkout <tag>
bun install
bun run db:push        # only if schema changed
bun run build
sudo systemctl restart fabss
```

Brief downtime equals the restart window (seconds). SQLite means no DB server
migration is needed between releases.
