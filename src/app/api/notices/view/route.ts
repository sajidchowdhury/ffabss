/**
 * POST /api/notices/view — §S11-b view counter.
 * Public, rate-limited per IP (60/hour); body: { slug }. Only counts notices
 * that are actually publicly visible (PUBLISHED, publishAt <= now).
 */
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/activity";
import { publishedNowWhere } from "@/lib/notices-public";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const limit = rateLimit(`notice-view:${getClientIp(req)}`, 60, 60 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const slug = typeof (body as { slug?: unknown })?.slug === "string" ? (body as { slug: string }).slug.trim() : "";
  if (!slug || slug.length > 220) {
    return NextResponse.json({ error: "নোটিশ পাওয়া যায়নি।" }, { status: 400 });
  }

  // Only publicly visible notices can accumulate views.
  const notice = await db.notice.findFirst({
    where: { slug, ...publishedNowWhere() },
    select: { id: true },
  });
  if (!notice) {
    return NextResponse.json({ error: "নোটিশ পাওয়া যায়নি।" }, { status: 404 });
  }

  await db.notice.update({ where: { id: notice.id }, data: { views: { increment: 1 } } });

  return NextResponse.json({ ok: true });
}
