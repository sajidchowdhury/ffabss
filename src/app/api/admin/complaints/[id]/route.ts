/**
 * /api/admin/complaints/[id] — §S12-b one-complaint operations.
 * GET   — full submission (identity data stays behind the role gate) with
 *         the append-only history timeline.
 * PATCH — assignment and notes only: the submitter's original content is
 *         immutable evidence (§6.2); CLOSED complaints stay editable for
 *         records but their status is changed through the status endpoint.
 * Capability: complaints. Activity-logged.
 */
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { firstZodError, complaintPatchSchema } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

async function resolveId(context: RouteContext): Promise<number | null> {
  const { id } = await context.params;
  const complaintId = Number(id);
  return Number.isInteger(complaintId) && complaintId > 0 ? complaintId : null;
}

export async function GET(_req: NextRequest, context: RouteContext) {
  const guard = await requireRole("complaints");
  if (!guard.ok) return guard.response;

  const complaintId = await resolveId(context);
  if (!complaintId) {
    return NextResponse.json({ error: "অভিযোগ পাওয়া যায়নি।" }, { status: 404 });
  }

  const complaint = await db.complaint.findUnique({
    where: { id: complaintId },
    include: {
      category: { select: { id: true, nameBn: true } },
      assignedTo: { select: { id: true, name: true, role: true } },
      statusHistory: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          fromStatus: true,
          toStatus: true,
          note: true,
          createdAt: true,
          changedBy: { select: { name: true, role: true } },
        },
      },
    },
  });
  if (!complaint) {
    return NextResponse.json({ error: "অভিযোগ পাওয়া যায়নি।" }, { status: 404 });
  }

  // Resolve the attachment through the media table — server-trusted mime
  // type and original filename for the safe viewer (§S12 task 5).
  let attachment: { filePath: string; originalName: string; mimeType: string; size: number } | null = null;
  if (complaint.attachmentPath) {
    const filename = complaint.attachmentPath.split("/").pop() ?? "";
    const media = await db.media.findFirst({
      where: { folder: "complaints", filename },
      select: { originalName: true, mimeType: true, size: true },
    });
    attachment = media
      ? { filePath: complaint.attachmentPath, originalName: media.originalName, mimeType: media.mimeType, size: media.size }
      : null;
  }

  return NextResponse.json({ complaint: { ...complaint, attachment } });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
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

  const parsed = complaintPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }
  const d = parsed.data;

  const existing = await db.complaint.findUnique({
    where: { id: complaintId },
    select: { id: true, trackingId: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "অভিযোগ পাওয়া যায়নি।" }, { status: 404 });
  }

  const data: Record<string, unknown> = {};
  if ("assignedToId" in d) {
    if (d.assignedToId !== null) {
      const user = await db.user.findUnique({
        where: { id: d.assignedToId },
        select: { id: true, isActive: true },
      });
      if (!user || !user.isActive) {
        return NextResponse.json({ error: "নির্বাচিত কর্মকর্তা পাওয়া যায়নি বা নিষ্ক্রিয় আছেন।" }, { status: 400 });
      }
    }
    data.assignedToId = d.assignedToId;
  }
  if (d.adminNotes !== undefined) data.adminNotes = d.adminNotes || null;
  if (d.resolutionNote !== undefined) data.resolutionNote = d.resolutionNote || null;

  await db.complaint.update({ where: { id: complaintId }, data });

  await logActivity({
    userId: session.uid,
    action: "COMPLAINT_UPDATE",
    entityType: "complaint",
    entityId: complaintId,
    description: `${session.name} অভিযোগ ${existing.trackingId} হালনাগাদ করেছেন`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
