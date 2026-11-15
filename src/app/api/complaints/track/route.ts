/**
 * /api/complaints/track — §S12-a public status lookup.
 * POST { trackingId, phone } — rate-limited 10/hour/IP. Requires BOTH the
 * tracking ID and the submitter's mobile; a miss on either returns the same
 * generic message (no enumeration). Response is privacy-safe: status,
 * category and the status timeline only — never name, phone, description,
 * attachment or internal notes (§6.2/§9).
 */
import { NextRequest, NextResponse } from "next/server";
import { firstZodError, complaintTrackSchema } from "@/lib/validation";
import { trackComplaint } from "@/lib/complaints";
import { getClientIp } from "@/lib/activity";
import { rateLimit, RATE_LIMITS } from "@/lib/rate-limit";

export const runtime = "nodejs";

const MISS_MESSAGE = "দেওয়া তথ্যের সাথে মিলে যাওয়া কোনো অভিযোগ খুঁজে পাওয়া যায়নি — ট্র্যাকিং আইডি ও মোবাইল নম্বর যাচাই করে আবার দিন।";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = rateLimit(`track:${ip}`, RATE_LIMITS.track.limit, RATE_LIMITS.track.windowMs);
  if (!limit.ok) {
    return NextResponse.json(
      { error: `অনেকগুলো চেষ্টা — ${Math.max(1, Math.ceil((limit.retryAfter ?? 60) / 60))} মিনিট পর আবার চেষ্টা করুন।` },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter ?? 3600) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = complaintTrackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const result = await trackComplaint(parsed.data.trackingId, parsed.data.phone);
  if (!result) {
    return NextResponse.json({ error: MISS_MESSAGE }, { status: 404 });
  }

  return NextResponse.json({ ok: true, complaint: result });
}
