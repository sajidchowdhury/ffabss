/**
 * /api/admin/committee-positions — §S8-a designation manager.
 * GET  — all designations in display order with member counts.
 * POST — create a designation (appended at the end of the order).
 * Capability: committees. Activity-logged; public /committee revalidated.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { positionCreateSchema, firstZodError } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

export async function GET() {
  const guard = await requireRole("committees");
  if (!guard.ok) return guard.response;

  const rows = await db.committeePosition.findMany({
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { members: true } } },
  });

  return NextResponse.json({
    positions: rows.map((row) => ({
      id: row.id,
      titleBn: row.titleBn,
      sortOrder: row.sortOrder,
      memberCount: row._count.members,
    })),
  });
}

export async function POST(req: NextRequest) {
  const guard = await requireRole("committees");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = positionCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const last = await db.committeePosition.findFirst({ orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });

  const created = await db.committeePosition.create({
    data: { titleBn: parsed.data.titleBn, sortOrder: (last?.sortOrder ?? 0) + 1 },
  });

  revalidatePath("/committee");

  await logActivity({
    userId: session.uid,
    action: "COMMITTEE_POSITION_CREATE",
    entityType: "committee_position",
    entityId: created.id,
    description: `${session.name} নতুন পদ যোগ করেছেন — "${created.titleBn}"`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, position: { id: created.id } }, { status: 201 });
}
