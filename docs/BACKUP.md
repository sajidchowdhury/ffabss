# Backup & Restore — FABSS

SQLite backup strategy and a restore drill for the FABSS website.

## 1. What must be backed up

| Asset | Location | Why |
|---|---|---|
| Database (everything: members, notices, complaints, settings, users) | `DATABASE_URL` target, default `db/custom.db` | The entire content of the association platform |
| Uploaded media | `public/uploads/` (folders: `media/`, `notices/`, …) | Member photos, notice attachments, about images, PDFs |
| `.env` | project root | Domain, DB path, secrets (store separately + securely) |
| Code | GitHub (`origin/main`) | Already versioned; tag `v1.0.0` = launch state |

## 2. Strategy

### 2.1 Nightly database snapshot (safe online copy)

SQLite is safe to copy while the app runs if you use the proper
backup call — it takes a consistent snapshot:

```bash
#!/usr/bin/env bash
# /srv/fabss/scripts/backup-db.sh
set -euo pipefail
DB=/srv/fabss/db/custom.db
OUT=/srv/backups/fabss
STAMP=$(date +%Y-%m-%d_%H%M)
mkdir -p "$OUT"
# Preferred: sqlite3 .backup (online, consistent)
sqlite3 "$DB" ".backup '$OUT/fabss-$STAMP.db'"
# Retain 30 days
find "$OUT" -name 'fabss-*.db' -mtime +30 -delete
echo "backup done: $OUT/fabss-$STAMP.db"
```

If `sqlite3` CLI is unavailable, bun can do the same through
`better-sqlite3`'s `backup()` — but the CLI is the simplest route
(`apt install sqlite3`).

> **Never** plain-copy (`cp`) the live `.db` file during writes — a crash
> mid-copy can tear the snapshot. `.backup` handles this.

### 2.2 Nightly media sync

```bash
#!/usr/bin/env bash
set -euo pipefail
rsync -a --delete /srv/fabss/public/uploads/ /srv/backups/fabss-uploads/
```

Media changes rarely; a nightly rsync plus the weekly off-site copy below is
sufficient.

### 2.3 Off-site copy

Keep at least one copy on a different machine:

```bash
# from the backup server
rsync -a backup@fabss-server:/srv/backups/fabss/ /srv/fabss-backups/
```

## 3. Schedule (cron)

```cron
# /etc/cron.d/fabss-backup
20 2 * * * fabss /srv/fabss/scripts/backup-db.sh >> /var/log/fabss-backup.log 2>&1
30 2 * * * fabss /srv/fabss/scripts/sync-uploads.sh >> /var/log/fabss-backup.log 2>&1
```

## 4. Restore drill (do this once before launch, then quarterly)

1. **Stop the app** (prevents writes during restore):
   ```bash
   sudo systemctl stop fabss
   ```
2. **Restore the database**:
   ```bash
   cp db/custom.db db/custom.db.broken   # keep the broken one for forensics
   cp /srv/backups/fabss/fabss-YYYY-MM-DD_HHMM.db db/custom.db
   ```
3. **Restore media** (if the whole volume was lost):
   ```bash
   rsync -a /srv/backups/fabss-uploads/ /srv/fabss/public/uploads/
   ```
4. **Start and verify**:
   ```bash
   sudo systemctl start fabss
   ```
   - Homepage renders with current settings
   - `/members` shows the member list from the backup date
   - `/notices` lists notices; download an attachment
   - Log into `/admin`, confirm a complaint's status history is present
5. **Record the drill** — date, backup file used, verification checklist
   result.

## 5. Integrity checks

```bash
# Verify a snapshot opens cleanly and passes integrity check
sqlite3 /srv/backups/fabss/fabss-YYYY-MM-DD_HHMM.db "PRAGMA integrity_check;"
sqlite3 /srv/backups/fabss/fabss-YYYY-MM-DD_HHMM.db "SELECT COUNT(*) FROM members;"
```

## 6. Retention policy (recommended)

| Copy | Frequency | Retained |
|---|---|---|
| Local snapshots | nightly | 30 days |
| Off-site rsync | nightly | 60 days |
| Monthly archive (off-site, immutable) | monthly | 1 year |

## 7. Before destructive operations

Any `db:push` with data loss, manual SQL, or bulk import/export → take a
**manual** snapshot first:

```bash
sqlite3 db/custom.db ".backup '/srv/backups/fabss/fabss-manual-$(date +%Y%m%d_%H%M).db'"
```
