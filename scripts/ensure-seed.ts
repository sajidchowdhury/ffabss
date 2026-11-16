/**
 * ensure-seed — dev startup guard.
 *
 * The sandbox environment occasionally resets the SQLite database file
 * (schema survives, rows are lost), which leaves the app without an admin
 * user or site settings until the seed is run again. This script runs before
 * `bun run dev` (package.json "predev") and self-heals: if the database has
 * no users at all, it runs the idempotent seed (prisma/seed.ts).
 *
 * Development-only by construction: predev never runs for production
 * `bun start`. Production seeding stays explicit (`db:seed` with
 * SEED_PRODUCTION=1 and real admin credentials).
 *
 * The seed is value-safe: its settings upserts refresh metadata only, never
 * overwriting admin-customized values.
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const users = await db.user.count();
await db.$disconnect();

if (users === 0) {
  console.log("[ensure-seed] empty database detected — running seed…");
  const proc = Bun.spawn(["bun", "prisma/seed.ts"], { stdout: "inherit", stderr: "inherit" });
  const code = await proc.exited;
  if (code !== 0) {
    console.error("[ensure-seed] seed failed with exit code", code);
    process.exit(1);
  }
} else {
  console.log(`[ensure-seed] database ready (${users} user${users > 1 ? "s" : ""}) — seed not needed`);
}
