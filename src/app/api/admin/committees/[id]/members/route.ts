/**
 * /api/admin/committees/[id]/members — §S8-a committee member management.
 * GET  — members of one committee (admin view, includes hidden profiles and
 *        phone visibility flags).
 * POST — add a member: photo, name, position, business, bio, phone with a
 *        showPhone toggle, showProfile toggle and an optional link to a full
 *        member record (S9 directory). Position and member-link ids are
 *        verified before insert.
 * Capability: committees. Activity-logged; public /committee revalidated.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { committeeMemberCreateSchema, firstZodError } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  const guard = await requireRole("committees");
  if (!guard.ok) return guard.response;

  const { id } = await context.params;
  const committeeId = Number(id);
  if (!Number.isInteger(committeeId) || committeeId <= 0) {
    return NextResponse.json({ error: "কমিটিটি পাওয়া যায়নি।" }, { status: 404 });
  }

  const members = await db.committeeMember.findMany({
    where: { committeeId },
    include: { position: { select: { id: true, titleBn: true, sortOrder: true } } },
    orderBy: [{ position: { sortOrder: "asc" } }, { sortOrder: "asc" }],
  });

  return NextResponse.json({
    members: members.map((m) => ({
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
  });
}

export async function POST(req: NextRequest, context: RouteContext) {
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

  const parsed = committeeMemberCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const committee = await db.committee.findUnique({ where: { id: committeeId }, select: { id: true, nameBn: true } });
  if (!committee) {
    return NextResponse.json({ error: "কমিটিটি পাওয়া যায়নি।" }, { status: 404 });
  }

  const position = await db.committeePosition.findUnique({ where: { id: parsed.data.positionId } });
  if (!position) {
    return NextResponse.json({ error: "নির্বাচিত পদটি পাওয়া যায়নি — আগে পদ যোগ করুন।" }, { status: 400 });
  }

  const memberId = parsed.data.memberId === "" || parsed.data.memberId === null ? null : parsed.data.memberId ?? null;
  if (memberId !== null) {
    const linked = await db.member.findUnique({ where: { id: memberId }, select: { id: true } });
    if (!linked) {
      return NextResponse.json({ error: "যুক্ত করা সদস্য রেকর্ডটি পাওয়া যায়নি।" }, { status: 400 });
    }
  }

  const last = await db.committeeMember.findFirst({
    where: { committeeId },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });

  const created = await db.committeeMember.create({
    data: {
      committeeId,
      positionId: parsed.data.positionId,
      name: parsed.data.name,
      photoPath: parsed.data.photoPath === "" ? null : parsed.data.photoPath || null,
      businessName: parsed.data.businessName === "" ? null : parsed.data.businessName || null,
      bio: parsed.data.bio === "" ? null : parsed.data.bio || null,
      phone: parsed.data.phone === "" ? null : parsed.data.phone || null,
      showPhone: parsed.data.showPhone,
      showProfile: parsed.data.showProfile,
      memberId,
      sortOrder: (last?.sortOrder ?? 0) + 1,
    },
  });

  revalidatePath("/committee");

  await logActivity({
    userId: session.uid,
    action: "COMMITTEE_MEMBER_CREATE",
    entityType: "committee_member",
    entityId: created.id,
    description: `${session.name} "${committee.nameBn}" কমিটিতে সদস্য যোগ করেছেন — ${created.name} (${position.titleBn})`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, member: { id: created.id } }, { status: 201 });
}
