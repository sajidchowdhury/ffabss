/**
 * Dynamic sitemap (§10) — static public routes + published notices + active
 * members. Degrades gracefully to static-only if the DB is unavailable.
 */
import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/seo";
import { publishedNowWhere } from "@/lib/notices-public";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/committee`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/members`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/notices`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/complaints`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
  ];

  try {
    const [notices, members] = await Promise.all([
      db.notice.findMany({
        where: publishedNowWhere(),
        select: { slug: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 500,
      }),
      db.member.findMany({
        where: { status: "ACTIVE" },
        select: { memberCode: true, updatedAt: true },
        orderBy: { memberCode: "asc" },
        take: 2000,
      }),
    ]);

    return [
      ...staticEntries,
      ...notices.map((n) => ({
        url: `${SITE_URL}/notices/${encodeURIComponent(n.slug)}`,
        lastModified: n.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
      ...members.map((m) => ({
        url: `${SITE_URL}/members/${encodeURIComponent(m.memberCode)}`,
        lastModified: m.updatedAt,
        changeFrequency: "monthly" as const,
        priority: 0.6,
      })),
    ];
  } catch {
    // Public SEO surface must not crash when the DB is briefly unavailable.
    return staticEntries;
  }
}
