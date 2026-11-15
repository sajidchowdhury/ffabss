/**
 * GET /api/admin/homepage — all homepage sections (including disabled) with
 * parsed configs, for the admin section editor. §8.2, homepage capability.
 */
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { parseSectionConfig } from "@/lib/homepage";

export const runtime = "nodejs";

export async function GET() {
  const guard = await requireRole("homepage");
  if (!guard.ok) return guard.response;

  const rows = await db.homepageSection.findMany({
    orderBy: { sortOrder: "asc" },
  });

  return NextResponse.json({
    sections: rows.map((row) => ({
      id: row.id,
      key: row.key,
      titleBn: row.titleBn,
      isEnabled: row.isEnabled,
      sortOrder: row.sortOrder,
      config: parseSectionConfig(row.config),
    })),
  });
}
