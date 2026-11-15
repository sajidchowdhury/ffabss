/**
 * POST /api/admin/homepage/reorder — persist the new section order. The body
 * must contain the complete list of section keys (a full permutation), so no
 * section can ever be orphaned. Public home is revalidated immediately.
 * §8.2, homepage capability. Activity-logged.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { firstZodError, homepageReorderSchema } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const guard = await requireRole("homepage");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = homepageReorderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  // Must be exactly the full set of existing keys.
  const existing = await db.homepageSection.findMany({ select: { key: true } });
  const existingKeys = existing.map((row) => row.key).sort();
  const orderKeys = [...new Set(parsed.data.order)].sort();
  if (existingKeys.length !== orderKeys.length || existingKeys.join("|") !== orderKeys.join("|")) {
    return NextResponse.json(
      { error: "সব সেকশনের ক্রম একসাথে পাঠাতে হবে — কোনো সেকশন বাদ দেওয়া যাবে না।" },
      { status: 400 },
    );
  }

  await db.$transaction(
    parsed.data.order.map((key, index) =>
      db.homepageSection.update({ where: { key }, data: { sortOrder: index + 1 } }),
    ),
  );

  revalidatePath("/");

  await logActivity({
    userId: session.uid,
    action: "HOMEPAGE_REORDER",
    entityType: "homepage_section",
    description: `${session.name} হোমপেজ সেকশনের ক্রম পরিবর্তন করেছেন`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
