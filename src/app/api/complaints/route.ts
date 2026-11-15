/**
 * /api/complaints — §S12-a public complaint submission.
 * POST — rate-limited 3/hour/IP (§9). Generates a `FABSS-C-YYYY-NNNN`
 * tracking ID, stores the complaint privately and appends the first
 * immutable history row (null → NEW). No auth: anyone may report, but
 * identity data is never publicly listable — it is readable only through
 * admin (role-gated) or tracking with BOTH ID + phone.
 */
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { firstZodError, complaintCreateSchema } from "@/lib/validation";
import { generateTrackingId } from "@/lib/complaints";
import { getClientIp, logActivity } from "@/lib/activity";
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit";

export const runtime = "nodejs";

/**
 * The client can only reference a file it actually uploaded through the
 * rate-limited attachment route — the media row must exist under
 * complaints/ (server-trusted mime/size; client values are display-only).
 */
async function resolveAttachment(
  item: { filePath: string; originalName: string; mimeType: string; size: number },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const filename = item.filePath.split("/").pop() ?? "";
  const media = await db.media.findFirst({
    where: { folder: "complaints", filename },
    select: { id: true },
  });
  if (!media) {
    return { ok: false, error: "অ্যাটাচমেন্ট খুঁজে পাওয়া যায়নি — আবার আপলোড করে জমা দিন।" };
  }
  return { ok: true };
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = rateLimit(`complaint:${ip}`, RATE_LIMITS.complaint.limit, RATE_LIMITS.complaint.windowMs);
  if (!limit.ok) {
    const minutes = Math.max(1, Math.ceil((limit.retryAfter ?? 60) / 60));
    return NextResponse.json(
      { error: `অনেকগুলো অভিযোগ জমা হয়েছে — ${minutes} মিনিট পর আবার চেষ্টা করুন।` },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter ?? 3600) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = complaintCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }
  const d = parsed.data;

  const category = await db.complaintCategory.findUnique({
    where: { id: d.categoryId },
    select: { id: true },
  });
  if (!category) {
    return NextResponse.json({ error: "অভিযোগের ধরন খুঁজে পাওয়া যায়নি — আবার নির্বাচন করুন।" }, { status: 400 });
  }

  if (d.attachment) {
    const attachment = await resolveAttachment(d.attachment);
    if (!attachment.ok) {
      return NextResponse.json({ error: attachment.error }, { status: 400 });
    }
  }

  const trackingId = await generateTrackingId();

  const created = await db.complaint.create({
    data: {
      trackingId,
      name: d.name,
      phone: d.phone,
      businessName: d.businessName || null,
      categoryId: d.categoryId,
      description: d.description,
      attachmentPath: d.attachment?.filePath ?? null,
      status: "NEW",
      statusHistory: {
        create: { fromStatus: null, toStatus: "NEW", note: null, changedById: null },
      },
    },
    select: { id: true, trackingId: true },
  });

  await logActivity({
    userId: null,
    action: "COMPLAINT_SUBMIT",
    entityType: "complaint",
    entityId: created.id,
    description: `নতুন অভিযোগ জমা হয়েছে — ${created.trackingId}`,
    ipAddress: ip,
  });

  return NextResponse.json({ ok: true, trackingId: created.trackingId }, { status: 201 });
}
