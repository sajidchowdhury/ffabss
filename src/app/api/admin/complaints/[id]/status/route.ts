/**
 * /api/admin/complaints/[id]/status — §S12-b workflow transitions.
 * POST — moves নতুন → পর্যালোচনাধীন → ব্যবস্থা গ্রহণ করা হচ্ছে → সমাধান হয়েছে →
 *        বন্ধ (any forward step; one-step reopen for corrections). Every
 *        change appends one immutable history row — no edits, no deletes
 *        (§6.2 append-only). Same-status changes are rejected.
 * Capability: complaints. Activity-logged.
 */
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { firstZodError, complaintStatusSchema, COMPLAINT_STATUS_LABELS_BN } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

async function resolveId(context: RouteContext): Promise<number | null> {
  const { id } = await context.params;
  const complaintId = Number(id);
  return Number.isInteger(complaintId) && complaintId > 0 ? complaintId : null;
}

export async function POST(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("complaints");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const complaintId = await resolveId(context);
  if (!complaintId) {
    return NextResponse.json({ error: "অভিযোগ পাওয়া যায়নি।" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = complaintStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }
  const { status: toStatus, note } = parsed.data;

  const existing = await db.complaint.findUnique({
    where: { id: complaintId },
    select: { id: true, trackingId: true, status: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "অভিযোগ পাওয়া যায়নি।" }, { status: 404 });
  }
  if (existing.status === toStatus) {
    return NextResponse.json({ error: "অভিযোগটি ইতিমধ্যে এই অবস্থায় আছে।" }, { status: 400 });
  }

  await db.$transaction([
    db.complaint.update({ where: { id: complaintId }, data: { status: toStatus } }),
    db.complaintStatusHistory.create({
      data: {
        complaintId,
        fromStatus: existing.status,
        toStatus,
        note: note || null,
        changedById: session.uid,
      },
    }),
  ]);

  await logActivity({
    userId: session.uid,
    action: "COMPLAINT_STATUS",
    entityType: "complaint",
    entityId: complaintId,
    description: `${session.name} অভিযোগ ${existing.trackingId} এর অবস্থা পরিবর্তন করেছেন — ${COMPLAINT_STATUS_LABELS_BN[existing.status as keyof typeof COMPLAINT_STATUS_LABELS_BN] ?? existing.status} → ${COMPLAINT_STATUS_LABELS_BN[toStatus]}`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, status: toStatus });
}
