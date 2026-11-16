/**
 * Canonical about-section definitions (PROJECT_PLAN.md §8.2) — the six fixed
 * sections every FABSS deployment exposes in the admin editor (/admin/about)
 * and on the public /about page. Sections are slug-keyed rows: the editor can
 * only edit existing rows, so these MUST exist in the database for about
 * content to be editable at all.
 *
 * Single source of truth shared by:
 *  - prisma/seed.ts (creates the rows, also in production mode)
 *  - GET /api/admin/about (self-heals any database missing rows, so a
 *    production database seeded before this guarantee is repaired on first
 *    visit of the admin editor — no manual SQL or re-seed required)
 *
 * Keep titles in Bengali; admins may rename sections afterwards (stored
 * values are never overwritten by re-seeding — only missing rows are created).
 */
export const ABOUT_SECTION_DEFAULTS = [
  { slug: "introduction", titleBn: "পরিচিতি", sortOrder: 1 },
  { slug: "history", titleBn: "আমাদের ইতিহাস", sortOrder: 2 },
  { slug: "objectives", titleBn: "লক্ষ্য ও উদ্দেশ্য", sortOrder: 3 },
  { slug: "activities", titleBn: "কার্যক্রম", sortOrder: 4 },
  { slug: "constitution", titleBn: "গঠনতন্ত্র", sortOrder: 5 },
  { slug: "future_plan", titleBn: "ভবিষ্যৎ পরিকল্পনা", sortOrder: 6 },
] as const;
