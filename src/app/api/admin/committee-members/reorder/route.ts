/**
 * POST /api/admin/committee-members/reorder — persist the new member order
 * within one committee. The body must contain the committee id plus the
 * complete list of that committee's member ids (a full permutation), so no
 * member can be orphaned or moved across committees by reordering.
 * §S8-a, committees capability. Activity-logged; public /committee revalidated.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { committeeMemberReorderSchema, firstZodError } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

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

  const parsed = committeeMemberReorderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const { committeeId, order } = parsed.data;

  const committee = await db.committee.findUnique({ where: { id: committeeId }, select: { id: true, nameBn: true } });
  if (!committee) {
    return NextResponse.json({ error: "কমিটিটি পাওয়া যায়নি।" }, { status: 404 });
  }

  const rows = await db.committeeMember.findMany({ where: { committeeId }, select: { id: true } });
  const existingIds = rows.map((row) => row.id).sort((a, b) => a - b);
  const orderIds = [...new Set(order)].sort((a, b) => a - b);
  if (existingIds.length !== orderIds.length || existingIds.join("|") !== orderIds.join("|")) {
    return NextResponse.json(
      { error: "এই কমিটির সব সদস্যের ক্রম একসাথে পাঠাতে হবে — কোনো সদস্য বাদ দেওয়া যাবে না।" },
      { status: 400 },
    );
  }

  await db.$transaction(
    order.map((id, index) => db.committeeMember.update({ where: { id }, data: { sortOrder: index + 1 } })),
  );

  revalidatePath("/committee");

  await logActivity({
    userId: session.uid,
    action: "COMMITTEE_MEMBER_REORDER",
    entityType: "committee_member",
    description: `${session.name} "${committee.nameBn}" কমিটির সদস্যদের ক্রম পরিবর্তন করেছেন`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
