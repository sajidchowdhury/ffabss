/**
 * GET /api/admin/about — all about sections (including unpublished) for the
 * admin section editor, ordered by the admin-defined sort order. §8.2, about
 * capability (SUPER_ADMIN, ADMIN, EDITOR).
 */
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const guard = await requireRole("about");
  if (!guard.ok) return guard.response;

  const rows = await db.aboutSection.findMany({
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      slug: true,
      titleBn: true,
      content: true,
      imagePath: true,
      pdfPath: true,
      sortOrder: true,
      isPublished: true,
      updatedAt: true,
    },
  });

  return NextResponse.json({ sections: rows });
}
