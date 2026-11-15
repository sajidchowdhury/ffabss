/**
 * POST /api/admin/upload — §8.2 (Editor+, i.e. every admin role).
 * Validates via magic bytes, saves under public/uploads/<folder>/, registers
 * a media record, rate-limited 20/hour per session, activity-logged.
 */
import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { getClientIp, logActivity } from "@/lib/activity";
import { RATE_LIMITS, rateLimit } from "@/lib/rate-limit";
import { saveUpload, UPLOAD_FOLDERS, type UploadFolder } from "@/lib/upload";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const guard = await requireRole("media");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const limit = rateLimit(`upload:${session.uid}`, RATE_LIMITS.upload.limit, RATE_LIMITS.upload.windowMs);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "আপলোডের সীমা শেষ — এক ঘণ্টা পরে আবার চেষ্টা করুন।" },
      { status: 429, headers: { "retry-after": String(limit.retryAfter ?? 3600) } },
    );
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "ফাইল নির্বাচন করুন।" }, { status: 400 });
  }

  const folderRaw = String(form.get("folder") ?? "media");
  const folder = (UPLOAD_FOLDERS as readonly string[]).includes(folderRaw) ? (folderRaw as UploadFolder) : "media";

  const result = await saveUpload(file, folder);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  await logActivity({
    userId: session.uid,
    action: "UPLOAD",
    entityType: "media",
    entityId: result.mediaId,
    description: `${session.name} একটি ফাইল আপলোড করেছেন (${folder})`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({
    ok: true,
    url: result.url,
    mediaId: result.mediaId,
    originalName: result.originalName,
    mimeType: result.mimeType,
    size: result.size,
  });
}
