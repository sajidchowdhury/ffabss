/**
 * /api/admin/committee-positions/[id] — §S8-a one-designation operations.
 * PATCH  — rename a designation (public pages update immediately).
 * DELETE — remove a designation. Blocked with a clear Bengali message while
 *          any committee member still holds it (FK restrict), so history can
 *          never reference a missing designation.
 * Capability: committees. Activity-logged; public /committee revalidated.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { positionPatchSchema, firstZodError } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("committees");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const { id } = await context.params;
  const positionId = Number(id);
  if (!Number.isInteger(positionId) || positionId <= 0) {
    return NextResponse.json({ error: "পদটি পাওয়া যায়নি।" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = positionPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const existing = await db.committeePosition.findUnique({ where: { id: positionId } });
  if (!existing) {
    return NextResponse.json({ error: "পদটি পাওয়া যায়নি।" }, { status: 404 });
  }

  const updated = await db.committeePosition.update({
    where: { id: positionId },
    data: { titleBn: parsed.data.titleBn },
  });

  revalidatePath("/committee");

  await logActivity({
    userId: session.uid,
    action: "COMMITTEE_POSITION_UPDATE",
    entityType: "committee_position",
    entityId: updated.id,
    description: `${session.name} পদ "${existing.titleBn}" এর নাম বদলে "${updated.titleBn}" করেছেন`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("committees");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const { id } = await context.params;
  const positionId = Number(id);
  if (!Number.isInteger(positionId) || positionId <= 0) {
    return NextResponse.json({ error: "পদটি পাওয়া যায়নি।" }, { status: 404 });
  }

  const existing = await db.committeePosition.findUnique({ where: { id: positionId } });
  if (!existing) {
    return NextResponse.json({ error: "পদটি পাওয়া যায়নি।" }, { status: 404 });
  }

  try {
    await db.committeePosition.delete({ where: { id: positionId } });
  } catch (error) {
    // FK restrict — the designation is still held by committee members.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return NextResponse.json(
        { error: "এই পদে এখনো সদস্য আছেন — আগে সংশ্লিষ্ট সদস্যদের পদ বদলান বা সরান।" },
        { status: 409 },
      );
    }
    throw error;
  }

  revalidatePath("/committee");

  await logActivity({
    userId: session.uid,
    action: "COMMITTEE_POSITION_DELETE",
    entityType: "committee_position",
    entityId: positionId,
    description: `${session.name} পদ "${existing.titleBn}" মুছে ফেলেছেন`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
