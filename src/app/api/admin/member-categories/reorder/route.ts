/**
 * /api/admin/member-categories/reorder — §S9 category ordering.
 * Body: { order: [id, id, ...] } — the complete permutation, matching the
 * drag-sortable list in the categories manager.
 * Capability: members. Activity-logged; public /members revalidated.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { firstZodError, memberCategoryReorderSchema } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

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

  const parsed = memberCategoryReorderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  await db.$transaction(
    parsed.data.order.map((id, index) => db.memberCategory.update({ where: { id }, data: { sortOrder: index + 1 } })),
  );

  revalidatePath("/members");
  revalidatePath("/");

  await logActivity({
    userId: session.uid,
    action: "MEMBER_CATEGORY_REORDER",
    entityType: "member_category",
    description: `${session.name} সদস্য ক্যাটাগরির ক্রম পরিবর্তন করেছেন`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
