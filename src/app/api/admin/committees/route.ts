/**
 * /api/admin/committees — §S8-a committee management.
 * GET    — all committees (current first, then by admin sort order) with
 *          member counts, for the admin directory pages.
 * POST   — create a committee; when isCurrent=true any previously current
 *          committee is archived inside a transaction (only one current).
 * Committees are never deleted (§S8 archive policy) — the PATCH endpoint's
 * isCurrent=false flow is the "শেষ কমিটি হিসেবে সংরক্ষণ" action.
 * Capability: committees. Activity-logged; public /committee revalidated.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { committeeCreateSchema, firstZodError } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

function tenureToDate(value: string | undefined | null): Date | null {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return null;
  const date = new Date(`${trimmed}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function GET() {
  const guard = await requireRole("committees");
  if (!guard.ok) return guard.response;

  const rows = await db.committee.findMany({
    orderBy: [{ isCurrent: "desc" }, { sortOrder: "asc" }],
    include: { _count: { select: { members: true } } },
  });

  return NextResponse.json({
    committees: rows.map((row) => ({
      id: row.id,
      nameBn: row.nameBn,
      tenureStart: row.tenureStart ? row.tenureStart.toISOString() : null,
      tenureEnd: row.tenureEnd ? row.tenureEnd.toISOString() : null,
      isCurrent: row.isCurrent,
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

  const parsed = committeeCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const last = await db.committee.findFirst({ orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });

  const created = await db.$transaction(async (tx) => {
    if (parsed.data.isCurrent) {
      await tx.committee.updateMany({ where: { isCurrent: true }, data: { isCurrent: false } });
    }
    return tx.committee.create({
      data: {
        nameBn: parsed.data.nameBn,
        tenureStart: tenureToDate(parsed.data.tenureStart),
        tenureEnd: tenureToDate(parsed.data.tenureEnd),
        isCurrent: parsed.data.isCurrent,
        sortOrder: (last?.sortOrder ?? 0) + 1,
      },
    });
  });

  revalidatePath("/committee");

  await logActivity({
    userId: session.uid,
    action: "COMMITTEE_CREATE",
    entityType: "committee",
    entityId: created.id,
    description: `${session.name} নতুন কমিটি যোগ করেছেন — "${created.nameBn}"`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, committee: { id: created.id } }, { status: 201 });
}
