/**
 * /api/admin/members/[id] — §S9 one-member operations.
 * GET   — member detail for the edit form.
 * PATCH — partial update. Deactivation is the removal flow (soft status
 *         change, §S9 acceptance) — members are never hard-deleted because
 *         committee records may reference them.
 * Capability: members. Activity-logged; public /members + homepage revalidated.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { firstZodError, memberPatchSchema, MEMBER_STATUS_LABELS_BN } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

async function resolveId(context: RouteContext): Promise<number | null> {
  const { id } = await context.params;
  const memberId = Number(id);
  return Number.isInteger(memberId) && memberId > 0 ? memberId : null;
}

export async function GET(_req: NextRequest, context: RouteContext) {
  const guard = await requireRole("members");
  if (!guard.ok) return guard.response;

  const memberId = await resolveId(context);
  if (!memberId) {
    return NextResponse.json({ error: "সদস্য পাওয়া যায়নি।" }, { status: 404 });
  }

  const member = await db.member.findUnique({
    where: { id: memberId },
    include: {
      category: { select: { nameBn: true } },
      _count: { select: { committeeLinks: true } },
    },
  });
  if (!member) {
    return NextResponse.json({ error: "সদস্য পাওয়া যায়নি।" }, { status: 404 });
  }

  return NextResponse.json({
    member: {
      id: member.id,
      memberCode: member.memberCode,
      name: member.name,
      businessName: member.businessName,
      businessType: member.businessType,
      categoryId: member.categoryId,
      categoryNameBn: member.category.nameBn,
      businessAddress: member.businessAddress,
      phone: member.phone,
      whatsapp: member.whatsapp,
      description: member.description,
      photoPath: member.photoPath,
      businessPhotoPath: member.businessPhotoPath,
      status: member.status,
      isFeatured: member.isFeatured,
      showPhone: member.showPhone,
      showWhatsapp: member.showWhatsapp,
      showAddress: member.showAddress,
      committeeLinkCount: member._count.committeeLinks,
    },
  });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("members");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const memberId = await resolveId(context);
  if (!memberId) {
    return NextResponse.json({ error: "সদস্য পাওয়া যায়নি।" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = memberPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const existing = await db.member.findUnique({ where: { id: memberId } });
  if (!existing) {
    return NextResponse.json({ error: "সদস্য পাওয়া যায়নি।" }, { status: 404 });
  }

  if (parsed.data.categoryId !== undefined) {
    const category = await db.memberCategory.findUnique({ where: { id: parsed.data.categoryId } });
    if (!category) {
      return NextResponse.json({ error: "নির্বাচিত ক্যাটাগরি খুঁজে পাওয়া যায়নি — আবার নির্বাচন করুন।" }, { status: 400 });
    }
  }

  const updated = await db.member.update({
    where: { id: memberId },
    data: parsed.data,
  });

  revalidatePath("/members");
  revalidatePath("/");

  const statusNote =
    parsed.data.status !== undefined && parsed.data.status !== existing.status
      ? ` (অবস্থা: ${MEMBER_STATUS_LABELS_BN[parsed.data.status]})`
      : "";
  await logActivity({
    userId: session.uid,
    action: parsed.data.status !== undefined && parsed.data.status !== existing.status ? "MEMBER_STATUS_CHANGE" : "MEMBER_UPDATE",
    entityType: "member",
    entityId: updated.id,
    description: `${session.name} সদস্য হালনাগাদ করেছেন — ${existing.memberCode} "${updated.name}"${statusNote}`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
