/**
 * POST /api/admin/login — §8.2. Rate-limited (5/15min/IP), bcrypt verified,
 * JWT cookie issued, activity-logged. Bengali error messages.
 */
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createSessionCookie, verifyPassword } from "@/lib/auth";
import { loginSchema, firstZodError } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";
import { RATE_LIMITS, rateLimit, resetRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = rateLimit(`login:${ip}`, RATE_LIMITS.login.limit, RATE_LIMITS.login.windowMs);
  if (!limit.ok) {
    return NextResponse.json(
      { error: `অনেকবার চেষ্টা হয়েছে — ${Math.ceil((limit.retryAfter ?? 900) / 60)} মিনিট পরে আবার চেষ্টা করুন।` },
      { status: 429, headers: { "retry-after": String(limit.retryAfter ?? 900) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const user = await db.user.findUnique({ where: { email } });

  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return NextResponse.json({ error: "ইমেইল বা পাসওয়ার্ড সঠিক নয়।" }, { status: 401 });
  }

  if (!user.isActive) {
    return NextResponse.json(
      { error: "আপনার অ্যাকাউন্ট নিষ্ক্রিয় করা হয়েছে — প্রশাসকের সঙ্গে যোগাযোগ করুন।" },
      { status: 403 },
    );
  }

  await createSessionCookie({ uid: user.id, role: user.role, name: user.name, email: user.email });
  resetRateLimit(`login:${ip}`); // successful login clears failed attempts
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await logActivity({
    userId: user.id,
    action: "LOGIN",
    entityType: "user",
    entityId: user.id,
    description: `${user.name} লগইন করেছেন`,
    ipAddress: ip,
  });

  return NextResponse.json({
    ok: true,
    user: { id: user.id, name: user.name, role: user.role },
  });
}
