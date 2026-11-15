/**
 * /api/admin/committee-members/[id] — §S8-a one-member operations.
 * PATCH  — update any member field (position move, photo, contact visibility,
 *          profile visibility…). Linked member-record ids are verified.
 * DELETE — remove the member from the committee (committees themselves are
 *          never deleted, but their member rows are freely manageable).
 * Capability: committees. Activity-logged; public /committee revalidated.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { committeeMemberPatchSchema, firstZodError } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("committees");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const { id } = await context.params;
  const memberId = Number(id);
  if (!Number.isInteger(memberId) || memberId <= 0) {
    return NextResponse.json({ error: "সদস্যটি পাওয়া যায়নি।" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = committeeMemberPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const existing = await db.committeeMember.findUnique({
    where: { id: memberId },
    include: { committee: { select: { id: true, nameBn: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "সদস্যটি পাওয়া যায়নি।" }, { status: 404 });
  }

  const data: Record<string, unknown> = {};
  if (parsed.data.positionId !== undefined) {
    const position = await db.committeePosition.findUnique({ where: { id: parsed.data.positionId } });
    if (!position) {
      return NextResponse.json({ error: "নির্বাচিত পদটি পাওয়া যায়নি।" }, { status: 400 });
    }
    data.positionId = parsed.data.positionId;
  }
  if (parsed.data.name !== undefined) data.name = parsed.data.name;
  if (parsed.data.photoPath !== undefined) data.photoPath = parsed.data.photoPath === "" ? null : parsed.data.photoPath;
  if (parsed.data.businessName !== undefined) data.businessName = parsed.data.businessName === "" ? null : parsed.data.businessName;
  if (parsed.data.bio !== undefined) data.bio = parsed.data.bio === "" ? null : parsed.data.bio;
  if (parsed.data.phone !== undefined) data.phone = parsed.data.phone === "" ? null : parsed.data.phone;
  if (parsed.data.showPhone !== undefined) data.showPhone = parsed.data.showPhone;
  if (parsed.data.showProfile !== undefined) data.showProfile = parsed.data.showProfile;
  if (parsed.data.memberId !== undefined) {
    const memberIdLink = parsed.data.memberId === "" || parsed.data.memberId === null ? null : parsed.data.memberId;
    if (memberIdLink !== null) {
      const linked = await db.member.findUnique({ where: { id: memberIdLink }, select: { id: true } });
      if (!linked) {
        return NextResponse.json({ error: "যুক্ত করা সদস্য রেকর্ডটি পাওয়া যায়নি।" }, { status: 400 });
      }
    }
    data.memberId = memberIdLink;
  }

  await db.committeeMember.update({ where: { id: memberId }, data });

  revalidatePath("/committee");

  await logActivity({
    userId: session.uid,
    action: "COMMITTEE_MEMBER_UPDATE",
    entityType: "committee_member",
    entityId: memberId,
    description: `${session.name} "${existing.committee.nameBn}" কমিটির সদস্য ${existing.name} এর তথ্য হালনাগাদ করেছেন`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("committees");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const { id } = await context.params;
  const memberId = Number(id);
  if (!Number.isInteger(memberId) || memberId <= 0) {
    return NextResponse.json({ error: "সদস্যটি পাওয়া যায়নি।" }, { status: 404 });
  }

  const existing = await db.committeeMember.findUnique({
    where: { id: memberId },
    include: { committee: { select: { id: true, nameBn: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "সদস্যটি পাওয়া যায়নি।" }, { status: 404 });
  }

  await db.committeeMember.delete({ where: { id: memberId } });

  revalidatePath("/committee");

  await logActivity({
    userId: session.uid,
    action: "COMMITTEE_MEMBER_DELETE",
    entityType: "committee_member",
    entityId: memberId,
    description: `${session.name} "${existing.committee.nameBn}" কমিটি থেকে সদস্য ${existing.name} কে সরিয়েছেন`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
