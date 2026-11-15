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

// ─── Preview data (§S6) ─────────────────────────────────────────────────────

export type LeaderMessageData = {
  position: string;
  name: string;
  photoPath: string | null;
  shortMessage: string;
  fullMessage: string;
};

/** Active message for one leader position (PRESIDENT | GENERAL_SECRETARY). */
export async function getActiveLeaderMessage(position: string): Promise<LeaderMessageData | null> {
  const row = await db.leaderMessage.findFirst({
    where: { position, isActive: true },
    orderBy: { updatedAt: "desc" },
  });
  if (!row) return null;
  return {
    position: row.position,
    name: row.name,
    photoPath: row.photoPath,
    shortMessage: row.shortMessage,
    fullMessage: row.fullMessage,
  };
}

export type CommitteePreviewData = {
  committeeName: string;
  members: { id: number; name: string; photoPath: string | null; businessName: string | null; positionBn: string }[];
};

/** Top committee members of the current committee, ordered by position rank. */
export async function getCommitteePreview(limit: number): Promise<CommitteePreviewData | null> {
  const committee = await db.committee.findFirst({
    where: { isCurrent: true },
    orderBy: { sortOrder: "asc" },
  });
  if (!committee) return null;

  const members = await db.committeeMember.findMany({
    where: { committeeId: committee.id, showProfile: true },
    include: { position: { select: { titleBn: true, sortOrder: true } } },
    orderBy: [{ position: { sortOrder: "asc" } }, { sortOrder: "asc" }],
    take: limit,
  });
  if (members.length === 0) return null;

  return {
    committeeName: committee.nameBn,
    members: members.map((m) => ({
      id: m.id,
      name: m.name,
      photoPath: m.photoPath,
      businessName: m.businessName,
      positionBn: m.position.titleBn,
    })),
  };
}

export type FeaturedMemberData = {
  memberCode: string;
  name: string;
  businessName: string | null;
  photoPath: string | null;
};

/** Featured + active members for the homepage row. */
export async function getFeaturedMembers(limit: number): Promise<FeaturedMemberData[]> {
  const members = await db.member.findMany({
    where: { isFeatured: true, status: "ACTIVE" },
    orderBy: { memberCode: "asc" },
    take: limit,
    select: { memberCode: true, name: true, businessName: true, photoPath: true },
  });
  return members;
}

export type NoticePreviewData = {
  slug: string;
  titleBn: string;
  excerpt: string | null;
  isPinned: boolean;
  date: Date | null;
};

/** Latest published notices for the homepage preview. */
export async function getLatestNotices(limit: number): Promise<NoticePreviewData[]> {
  const notices = await db.notice.findMany({
    where: { status: "PUBLISHED", publishAt: { lte: new Date() } },
    orderBy: [{ isPinned: "desc" }, { publishAt: "desc" }],
    take: limit,
    select: { slug: true, titleBn: true, excerpt: true, isPinned: true, publishAt: true, createdAt: true },
  });
  return notices.map((n) => ({
    slug: n.slug,
    titleBn: n.titleBn,
    excerpt: n.excerpt,
    isPinned: n.isPinned,
    date: n.publishAt ?? n.createdAt,
  }));
}
