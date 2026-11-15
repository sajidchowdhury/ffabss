/**
 * POST /api/admin/about/reorder — persist the new about-section order. The
 * body must contain the complete list of section slugs (a full permutation),
 * so no section can ever be orphaned. Public /about is revalidated
 * immediately. §S7, about capability. Activity-logged.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { aboutReorderSchema, firstZodError } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const guard = await requireRole("about");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = aboutReorderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  // Must be exactly the full set of existing slugs.
  const existing = await db.aboutSection.findMany({ select: { slug: true } });
  const existingSlugs = existing.map((row) => row.slug).sort();
  const orderSlugs = [...new Set(parsed.data.order)].sort();
  if (existingSlugs.length !== orderSlugs.length || existingSlugs.join("|") !== orderSlugs.join("|")) {
    return NextResponse.json(
      { error: "সব সেকশনের ক্রম একসাথে পাঠাতে হবে — কোনো সেকশন বাদ দেওয়া যাবে না।" },
      { status: 400 },
    );
  }

  await db.$transaction(
    parsed.data.order.map((slug, index) =>
      db.aboutSection.update({ where: { slug }, data: { sortOrder: index + 1 } }),
    ),
  );

  revalidatePath("/about");

  await logActivity({
    userId: session.uid,
    action: "ABOUT_REORDER",
    entityType: "about_section",
    description: `${session.name} আমাদের সম্পর্কে পাতার সেকশনের ক্রম পরিবর্তন করেছেন`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
