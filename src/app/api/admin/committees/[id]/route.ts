/**
 * /api/admin/committees/[id] — §S8-a one-committee operations.
 * GET   — committee detail with its members (position-rank ordered), for the
 *         admin member-management panel.
 * PATCH — update name / tenure / current flag. Setting isCurrent=true archives
 *         the previously current committee (transaction); setting it false is
 *         the "শেষ কমিটি হিসেবে সংরক্ষণ" archive flow. Committees are never
 *         deleted, so there is no DELETE here (§S8).
 * Capability: committees. Activity-logged; public /committee revalidated.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { committeePatchSchema, firstZodError } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

function tenureToDate(value: string | undefined | null): Date | null | undefined {
  if (value === undefined) return undefined;
  const trimmed = (value ?? "").trim();
  if (!trimmed) return null;
  const date = new Date(`${trimmed}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function GET(_req: NextRequest, context: RouteContext) {
  const guard = await requireRole("committees");
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const committeeId = Number(id);
  if (!Number.isInteger(committeeId) || committeeId <= 0) {
    return NextResponse.json({ error: "কমিটিটি পাওয়া যায়নি।" }, { status: 404 });
  }

  const committee = await db.committee.findUnique({
    where: { id: committeeId },
    include: {
      members: {
        include: { position: { select: { id: true, titleBn: true, sortOrder: true } } },
        orderBy: [{ position: { sortOrder: "asc" } }, { sortOrder: "asc" }],
      },
    },
  });
  if (!committee) {
    return NextResponse.json({ error: "কমিটিটি পাওয়া যায়নি।" }, { status: 404 });
  }

  return NextResponse.json({
    committee: {
      id: committee.id,
      nameBn: committee.nameBn,
      tenureStart: committee.tenureStart ? committee.tenureStart.toISOString() : null,
      tenureEnd: committee.tenureEnd ? committee.tenureEnd.toISOString() : null,
      isCurrent: committee.isCurrent,
      sortOrder: committee.sortOrder,
      members: committee.members.map((m) => ({
        id: m.id,
        positionId: m.positionId,
        positionBn: m.position.titleBn,
        positionOrder: m.position.sortOrder,
        name: m.name,
        photoPath: m.photoPath,
        businessName: m.businessName,
        bio: m.bio,
        phone: m.phone,
        showPhone: m.showPhone,
        showProfile: m.showProfile,
        memberId: m.memberId,
        sortOrder: m.sortOrder,
      })),
    },
  });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("committees");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const { id } = await context.params;
  const committeeId = Number(id);
  if (!Number.isInteger(committeeId) || committeeId <= 0) {
    return NextResponse.json({ error: "কমিটিটি পাওয়া যায়নি।" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = committeePatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const existing = await db.committee.findUnique({ where: { id: committeeId } });
  if (!existing) {
    return NextResponse.json({ error: "কমিটিটি পাওয়া যায়নি।" }, { status: 404 });
  }

  const data: { nameBn?: string; tenureStart?: Date | null; tenureEnd?: Date | null; isCurrent?: boolean } = {};
  if (parsed.data.nameBn !== undefined) data.nameBn = parsed.data.nameBn;
  const start = tenureToDate(parsed.data.tenureStart);
  if (start !== undefined) data.tenureStart = start;
  const end = tenureToDate(parsed.data.tenureEnd);
  if (end !== undefined) data.tenureEnd = end;
  if (parsed.data.isCurrent !== undefined) data.isCurrent = parsed.data.isCurrent;

  // Cross-check tenure against the effective start/end after this patch.
  const effectiveStart = data.tenureStart !== undefined ? data.tenureStart : existing.tenureStart;
  const effectiveEnd = data.tenureEnd !== undefined ? data.tenureEnd : existing.tenureEnd;
  if (effectiveStart && effectiveEnd && effectiveEnd < effectiveStart) {
    return NextResponse.json({ error: "মেয়াদের শেষ তারিখ শুরুর তারিখের আগে হতে পারে না।" }, { status: 400 });
  }

  const updated = await db.$transaction(async (tx) => {
    if (data.isCurrent === true) {
      // Only one current committee — archive the previous holder first.
      await tx.committee.updateMany({ where: { isCurrent: true, id: { not: committeeId } }, data: { isCurrent: false } });
    }
    return tx.committee.update({ where: { id: committeeId }, data });
  });

  revalidatePath("/committee");

  const archiveNote = existing.isCurrent && updated.isCurrent === false ? " (শেষ কমিটি হিসেবে সংরক্ষিত)" : "";
  await logActivity({
    userId: session.uid,
    action: data.isCurrent === false && existing.isCurrent ? "COMMITTEE_ARCHIVE" : "COMMITTEE_UPDATE",
    entityType: "committee",
    entityId: updated.id,
    description: `${session.name} কমিটি হালনাগাদ করেছেন — "${updated.nameBn}"${archiveNote}`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
