/**
 * PATCH /api/admin/homepage/[key] — toggle a section's visibility and/or save
 * its config JSON. Config is validated against the section's schema (unknown
 * fields stripped) and the public home page is revalidated immediately.
 * §8.2, homepage capability. Activity-logged.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import {
  HOMEPAGE_SECTION_KEYS,
  SECTION_CONFIG_SCHEMAS,
  firstZodError,
  homepageSectionPatchSchema,
  type HomepageSectionKey,
} from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ key: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("homepage");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const { key } = await context.params;
  if (!(HOMEPAGE_SECTION_KEYS as readonly string[]).includes(key)) {
    return NextResponse.json({ error: "অজানা হোমপেজ সেকশন।" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = homepageSectionPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const data: { isEnabled?: boolean; config?: string } = {};
  if (parsed.data.isEnabled !== undefined) {
    data.isEnabled = parsed.data.isEnabled;
  }
  if (parsed.data.config !== undefined) {
    const configResult = SECTION_CONFIG_SCHEMAS[key as HomepageSectionKey].safeParse(parsed.data.config);
    if (!configResult.success) {
      return NextResponse.json({ error: firstZodError(configResult.error) }, { status: 400 });
    }
    data.config = JSON.stringify(configResult.data);
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "সংরক্ষণের জন্য কিছু দেওয়া হয়নি।" }, { status: 400 });
  }

  const existing = await db.homepageSection.findUnique({ where: { key } });
  if (!existing) {
    return NextResponse.json({ error: "সেকশনটি পাওয়া যায়নি।" }, { status: 404 });
  }

  const updated = await db.homepageSection.update({ where: { key }, data });

  // Public home must reflect the change immediately.
  revalidatePath("/");

  await logActivity({
    userId: session.uid,
    action: "HOMEPAGE_SECTION_UPDATE",
    entityType: "homepage_section",
    entityId: updated.id,
    description: `${session.name} হোমপেজের "${updated.titleBn}" সেকশন হালনাগাদ করেছেন`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
