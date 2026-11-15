/**
 * /api/admin/notice-categories/[id] — §S11-a one-category operations.
 * PATCH  — rename a category.
 * DELETE — allowed only while the category holds no notices (FK is Restrict,
 *          so we check first and return a clear Bengali error).
 * Capability: notices. Activity-logged; public /notices revalidated.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { firstZodError, noticeCategoryPatchSchema } from "@/lib/validation";
import { toBn } from "@/lib/bangla";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

async function resolveId(context: RouteContext): Promise<number | null> {
  const { id } = await context.params;
  const categoryId = Number(id);
  return Number.isInteger(categoryId) && categoryId > 0 ? categoryId : null;
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("notices");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const categoryId = await resolveId(context);
  if (!categoryId) {
    return NextResponse.json({ error: "ক্যাটাগরি পাওয়া যায়নি।" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = noticeCategoryPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const existing = await db.noticeCategory.findUnique({ where: { id: categoryId } });
  if (!existing) {
    return NextResponse.json({ error: "ক্যাটাগরি পাওয়া যায়নি।" }, { status: 404 });
  }

  if (parsed.data.nameBn !== existing.nameBn) {
    const clash = await db.noticeCategory.findUnique({ where: { nameBn: parsed.data.nameBn } });
    if (clash) {
      return NextResponse.json({ error: "এই নামে আরেকটি ক্যাটাগরি আছে — ভিন্ন নাম দিন।" }, { status: 400 });
    }
  }

  const updated = await db.noticeCategory.update({
    where: { id: categoryId },
    data: parsed.data,
  });

  revalidatePath("/notices");
  revalidatePath("/");

  await logActivity({
    userId: session.uid,
    action: "NOTICE_CATEGORY_UPDATE",
    entityType: "notice_category",
    entityId: updated.id,
    description: `${session.name} নোটিশ ক্যাটাগরির নাম হালনাগাদ করেছেন — "${existing.nameBn}" → "${updated.nameBn}"`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("notices");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const categoryId = await resolveId(context);
  if (!categoryId) {
    return NextResponse.json({ error: "ক্যাটাগরি পাওয়া যায়নি।" }, { status: 404 });
  }

  const existing = await db.noticeCategory.findUnique({
    where: { id: categoryId },
    include: { _count: { select: { notices: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "ক্যাটাগরি পাওয়া যায়নি।" }, { status: 404 });
  }

  if (existing._count.notices > 0) {
    return NextResponse.json(
      { error: `এই ক্যাটাগরিতে ${toBn(existing._count.notices)}টি নোটিশ আছে — আগে নোটিশগুলো অন্য ক্যাটাগরিতে সরান।` },
      { status: 400 },
    );
  }

  await db.noticeCategory.delete({ where: { id: categoryId } });

  revalidatePath("/notices");
  revalidatePath("/");

  await logActivity({
    userId: session.uid,
    action: "NOTICE_CATEGORY_DELETE",
    entityType: "notice_category",
    entityId: categoryId,
    description: `${session.name} খালি নোটিশ ক্যাটাগরি মুছে ফেলেছেন — "${existing.nameBn}"`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
