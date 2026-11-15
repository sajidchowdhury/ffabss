/**
 * /api/complaints/attachment — §S12-a public attachment upload.
 * POST multipart "file" — optional evidence for the complaint form.
 * Rate-limited 20/hour/IP; extension + MIME + magic-byte validation via
 * saveUpload (images ≤ 2MB, PDF ≤ 5MB); stored under public/uploads/
 * complaints/ and registered in the media table. No auth: unauthenticated
 * but hardened — the stored row only becomes visible when referenced by a
 * complaint submission.
 */
import { NextRequest, NextResponse } from "next/server";
import { saveUpload } from "@/lib/upload";
import { getClientIp } from "@/lib/activity";
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = rateLimit(`complaint-upload:${ip}`, RATE_LIMITS.upload.limit, RATE_LIMITS.upload.windowMs);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "অনেকগুলো আপলোডের চেষ্টা — কিছুক্ষণ পর আবার চেষ্টা করুন।" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter ?? 3600) } },
    );
  }

  let file: File | null = null;
  try {
    const form = await req.formData();
    const value = form.get("file");
    if (value instanceof File) file = value;
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  if (!file) {
    return NextResponse.json({ error: "কোনো ফাইল পাওয়া যায়নি।" }, { status: 400 });
  }

  const result = await saveUpload(file, "complaints");
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json(
    {
      ok: true,
      url: result.url,
      originalName: result.originalName,
      mimeType: result.mimeType,
      size: result.size,
    },
    { status: 201 },
  );
}
