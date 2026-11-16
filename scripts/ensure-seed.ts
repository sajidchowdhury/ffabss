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
 *
 * Implemented with Node's built-in child_process.spawn so it type-checks
 * with the project's existing TypeScript configuration (no Bun global type
 * declarations required) and runs identically under Bun or Node.
 */
import { spawn } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

/** Runs `bun prisma/seed.ts`, streaming output, and resolves with its exit code. */
function runSeed(): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    // process.execPath is the running runtime binary (bun when launched via
    // `bun scripts/ensure-seed.ts`), so no PATH lookup or shell is involved.
    const proc = spawn(process.execPath, ["prisma/seed.ts"], {
      stdio: "inherit",
      cwd: process.cwd(),
    });
    proc.on("error", (err) => reject(err));
    proc.on("close", (code, signal) => {
      if (code !== null) resolve(code);
      else reject(new Error(`seed process terminated by signal ${signal ?? "unknown"}`));
    });
  });
}

async function main(): Promise<void> {
  const users = await db.user.count();

  if (users === 0) {
    console.log("[ensure-seed] empty database detected — running seed…");
    const exitCode = await runSeed();
    if (exitCode !== 0) {
      console.error("[ensure-seed] seed failed with exit code", exitCode);
      process.exitCode = 1;
      return;
    }
    console.log("[ensure-seed] seed completed");
  } else {
    console.log(`[ensure-seed] database ready (${users} user${users > 1 ? "s" : ""}) — seed not needed`);
  }
}

main()
  .catch((err: unknown) => {
    console.error("[ensure-seed] failed:", err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
