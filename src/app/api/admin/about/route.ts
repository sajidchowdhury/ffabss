/**
 * GET /api/admin/about — all about sections (including unpublished) for the
 * admin section editor, ordered by the admin-defined sort order. §8.2, about
 * capability (SUPER_ADMIN, ADMIN, EDITOR).
 *
 * Self-heal: the six fixed sections are slug-keyed rows the editor can only
 * edit — never create. Any database missing rows (e.g. a production database
 * seeded before about rows were guaranteed in every environment) is repaired
 * here on first editor visit, with empty unpublished content and canonical
 * titles. Existing rows are never modified, so admin-customized titles and
 * content are always preserved.
 */
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ABOUT_SECTION_DEFAULTS } from "@/lib/about-defaults";

export const runtime = "nodejs";

const SECTION_SELECT = {
  id: true,
  slug: true,
  titleBn: true,
  content: true,
  imagePath: true,
  pdfPath: true,
  sortOrder: true,
  isPublished: true,
  updatedAt: true,
} as const;

export async function GET() {
  const guard = await requireRole("about");
  if (!guard.ok) return guard.response;

  let rows = await db.aboutSection.findMany({
    orderBy: { sortOrder: "asc" },
    select: SECTION_SELECT,
  });

  if (rows.length < ABOUT_SECTION_DEFAULTS.length) {
    const existing = new Set(rows.map((row) => row.slug));
    for (const def of ABOUT_SECTION_DEFAULTS) {
      if (existing.has(def.slug)) continue;
      await db.aboutSection
        .upsert({
          where: { slug: def.slug },
          update: {}, // never touch an existing row
          create: {
            slug: def.slug,
            titleBn: def.titleBn,
            sortOrder: def.sortOrder,
            content: "",
            isPublished: false,
          },
        })
        .catch(() => {
          // Lost a concurrent-create race — the row exists now, nothing to do.
        });
    }
    rows = await db.aboutSection.findMany({
      orderBy: { sortOrder: "asc" },
      select: SECTION_SELECT,
    });
  }

  return NextResponse.json({ sections: rows });
}
