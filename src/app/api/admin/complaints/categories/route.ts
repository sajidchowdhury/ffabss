/**
 * /api/admin/complaints/categories — §S12-b filter source.
 * GET — complaint categories in display order with complaint counts.
 * Seeded in §S2; admin CRUD for categories is out of §S12 scope.
 * Capability: complaints.
 */
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const guard = await requireRole("complaints");
  if (!guard.ok) return guard.response;

  const categories = await db.complaintCategory.findMany({
    orderBy: { sortOrder: "asc" },
    select: { id: true, nameBn: true, sortOrder: true, _count: { select: { complaints: true } } },
  });

  return NextResponse.json({
    categories: categories.map((cat) => ({ id: cat.id, nameBn: cat.nameBn, sortOrder: cat.sortOrder, complaintCount: cat._count.complaints })),
  });
}
