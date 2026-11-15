/**
 * Server-side homepage data helpers (§S5) — section rows with parsed config,
 * plus live stat values resolved from the database and site settings.
 */
import { db } from "@/lib/db";
import { toEnDigits } from "@/lib/bangla";
import type { SettingsMap } from "@/lib/settings";

export type HomepageSectionRow = {
  id: number;
  key: string;
  titleBn: string;
  isEnabled: boolean;
  sortOrder: number;
  config: Record<string, unknown>;
};

export type HomeStats = { members: number; committee: number; notices: number };

/** Parse a section's stored JSON config defensively (never throws). */
export function parseSectionConfig(raw: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

/** Enabled sections in admin-defined order (public renderer). */
export async function getHomepageSections(): Promise<HomepageSectionRow[]> {
  const rows = await db.homepageSection.findMany({
    where: { isEnabled: true },
    orderBy: { sortOrder: "asc" },
  });
  return rows.map((row) => ({
    id: row.id,
    key: row.key,
    titleBn: row.titleBn,
    isEnabled: row.isEnabled,
    sortOrder: row.sortOrder,
    config: parseSectionConfig(row.config),
  }));
}

/** Live numbers behind the stats band — real queries, no demo values. */
export async function getHomeStats(): Promise<HomeStats> {
  const [members, committee, notices] = await Promise.all([
    db.member.count(),
    db.committeeMember.count({ where: { committee: { isCurrent: true } } }),
    db.notice.count({ where: { status: "PUBLISHED", publishAt: { lte: new Date() } } }),
  ]);
  return { members, committee, notices };
}

/**
 * Resolve one stats item's source to a display value.
 * Sources: "db_members" | "db_committee" | "db_notices" | "setting:<key>".
 * Returns null when the source cannot produce a number (stat is then hidden).
 */
export function resolveStatValue(
  source: string,
  stats: HomeStats,
  settings: SettingsMap,
): number | null {
  if (source === "db_members") return stats.members;
  if (source === "db_committee") return stats.committee;
  if (source === "db_notices") return stats.notices;
  if (source.startsWith("setting:")) {
    const raw = (settings[source.slice("setting:".length)] ?? "").trim();
    if (!raw) return null;
    const value = Number(toEnDigits(raw));
    return Number.isFinite(value) ? value : null;
  }
  return null;
}
