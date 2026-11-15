/**
 * PATCH /api/admin/about/[slug] — update one about section: Bengali title,
 * sanitized rich-text content, section image, constitution PDF and/or the
 * publish toggle. Content runs through the rich-text sanitizer before it is
 * stored (§S7 task 3) and the public /about page is revalidated immediately.
 * §8.2, about capability. Activity-logged.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { ABOUT_SECTION_KEYS, aboutSectionPatchSchema, firstZodError, type AboutSectionKey } from "@/lib/validation";
import { sanitizeRichText } from "@/lib/sanitize";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ slug: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("about");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const { slug } = await context.params;
  if (!(ABOUT_SECTION_KEYS as readonly string[]).includes(slug)) {
    return NextResponse.json({ error: "অজানা সেকশন।" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = aboutSectionPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const data: {
    titleBn?: string;
    content?: string;
    imagePath?: string | null;
    pdfPath?: string | null;
    isPublished?: boolean;
  } = {};

  if (parsed.data.titleBn !== undefined) data.titleBn = parsed.data.titleBn;
  if (parsed.data.content !== undefined) data.content = sanitizeRichText(parsed.data.content);
  if (parsed.data.imagePath !== undefined) data.imagePath = parsed.data.imagePath === "" ? null : parsed.data.imagePath;
  if (parsed.data.pdfPath !== undefined) data.pdfPath = parsed.data.pdfPath === "" ? null : parsed.data.pdfPath;
  if (parsed.data.isPublished !== undefined) data.isPublished = parsed.data.isPublished;

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "সংরক্ষণের জন্য কিছু দেওয়া হয়নি।" }, { status: 400 });
  }

  const existing = await db.aboutSection.findUnique({ where: { slug } });
  if (!existing) {
    return NextResponse.json({ error: "সেকশনটি পাওয়া যায়নি।" }, { status: 404 });
  }

  const updated = await db.aboutSection.update({ where: { slug }, data });

  // Public about page must reflect the change immediately.
  revalidatePath("/about");

  await logActivity({
    userId: session.uid,
    action: "ABOUT_SECTION_UPDATE",
    entityType: "about_section",
    entityId: updated.id,
    description: `${session.name} আমাদের সম্পর্কে পাতার "${updated.titleBn}" সেকশন হালনাগাদ করেছেন`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({
    ok: true,
    section: {
      id: updated.id,
      slug: updated.slug,
      titleBn: updated.titleBn,
      content: updated.content,
      imagePath: updated.imagePath,
      pdfPath: updated.pdfPath,
      sortOrder: updated.sortOrder,
      isPublished: updated.isPublished,
      updatedAt: updated.updatedAt,
    },
  });
}
