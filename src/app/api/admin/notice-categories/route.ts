/**
 * /api/admin/notice-categories — §S11-a notice categories manager.
 * GET  — categories in display order with notice counts.
 * POST — create a category (appended at the end of the order).
 * Capability: notices. Activity-logged; public /notices revalidated.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { firstZodError, noticeCategoryCreateSchema } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

export async function GET() {
  const guard = await requireRole("notices");
  if (!guard.ok) return guard.response;

  const rows = await db.noticeCategory.findMany({
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { notices: true } } },
  });

  return NextResponse.json({
    categories: rows.map((row) => ({
      id: row.id,
      nameBn: row.nameBn,
      sortOrder: row.sortOrder,
      noticeCount: row._count.notices,
    })),
  });
}

export async function POST(req: NextRequest) {
  const guard = await requireRole("notices");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = noticeCategoryCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const exists = await db.noticeCategory.findUnique({ where: { nameBn: parsed.data.nameBn } });
  if (exists) {
    return NextResponse.json({ error: "এই নামে ক্যাটাগরি আগে থেকেই আছে।" }, { status: 400 });
  }

  const last = await db.noticeCategory.findFirst({ orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });

  const created = await db.noticeCategory.create({
    data: { nameBn: parsed.data.nameBn, sortOrder: (last?.sortOrder ?? 0) + 1 },
  });

  revalidatePath("/notices");
  revalidatePath("/");

  await logActivity({
    userId: session.uid,
    action: "NOTICE_CATEGORY_CREATE",
    entityType: "notice_category",
    entityId: created.id,
    description: `${session.name} নতুন নোটিশ ক্যাটাগরি যোগ করেছেন — "${created.nameBn}"`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, category: { id: created.id } }, { status: 201 });
}
