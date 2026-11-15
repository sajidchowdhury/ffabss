/**
 * POST /api/admin/committee-positions/reorder — persist the new designation
 * order. The body must contain the complete list of position ids (a full
 * permutation), so no designation can ever be orphaned. This order drives
 * the public directory's grouping, so changes revalidate /committee.
 * §S8-a, committees capability. Activity-logged.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { positionReorderSchema, firstZodError } from "@/lib/validation";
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

  const parsed = positionReorderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const existing = await db.committeePosition.findMany({ select: { id: true } });
  const existingIds = existing.map((row) => row.id).sort((a, b) => a - b);
  const orderIds = [...new Set(parsed.data.order)].sort((a, b) => a - b);
  if (existingIds.length !== orderIds.length || existingIds.join("|") !== orderIds.join("|")) {
    return NextResponse.json(
      { error: "সব পদের ক্রম একসাথে পাঠাতে হবে — কোনো পদ বাদ দেওয়া যাবে না।" },
      { status: 400 },
    );
  }

  await db.$transaction(
    parsed.data.order.map((id, index) =>
      db.committeePosition.update({ where: { id }, data: { sortOrder: index + 1 } }),
    ),
  );

  revalidatePath("/committee");

  await logActivity({
    userId: session.uid,
    action: "COMMITTEE_POSITION_REORDER",
    entityType: "committee_position",
    description: `${session.name} পদের তালিকার ক্রম পরিবর্তন করেছেন`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
