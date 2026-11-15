/**
 * /api/admin/member-categories — §S9 categories manager.
 * GET  — categories in display order with member counts.
 * POST — create a category (appended at the end of the order).
 * Capability: members. Activity-logged; public /members revalidated.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { firstZodError, memberCategoryCreateSchema } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

export async function GET() {
  const guard = await requireRole("members");
  if (!guard.ok) return guard.response;

  const rows = await db.memberCategory.findMany({
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { members: true } } },
  });

  return NextResponse.json({
    categories: rows.map((row) => ({
      id: row.id,
      nameBn: row.nameBn,
      sortOrder: row.sortOrder,
      memberCount: row._count.members,
    })),
  });
}

export async function POST(req: NextRequest) {
  const guard = await requireRole("members");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = memberCategoryCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const exists = await db.memberCategory.findUnique({ where: { nameBn: parsed.data.nameBn } });
  if (exists) {
    return NextResponse.json({ error: "এই নামে ক্যাটাগরি আগে থেকেই আছে।" }, { status: 400 });
  }

  const last = await db.memberCategory.findFirst({ orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });

  const created = await db.memberCategory.create({
    data: { nameBn: parsed.data.nameBn, sortOrder: (last?.sortOrder ?? 0) + 1 },
  });

  revalidatePath("/members");
  revalidatePath("/");

  await logActivity({
    userId: session.uid,
    action: "MEMBER_CATEGORY_CREATE",
    entityType: "member_category",
    entityId: created.id,
    description: `${session.name} নতুন সদস্য ক্যাটাগরি যোগ করেছেন — "${created.nameBn}"`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, category: { id: created.id } }, { status: 201 });
}
