/**
 * /api/admin/members — §S9 member directory management.
 * GET  — paginated list with search (name/business/code), category, status and
 *        featured filters. Ordering: memberCode ascending (registration order).
 * POST — create a member; memberCode is generated server-side (§6.2 rule 4).
 * Capability: members. Activity-logged; public /members + homepage previews
 * revalidated.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { firstZodError, memberCreateSchema, membersQuerySchema } from "@/lib/validation";
import { nextMemberCode } from "@/lib/members";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const guard = await requireRole("members");
  if (!guard.ok) return guard.response;

  const sp = req.nextUrl.searchParams;
  const parsed = membersQuerySchema.safeParse({
    page: sp.get("page") ?? undefined,
    pageSize: sp.get("pageSize") ?? undefined,
    q: sp.get("q") ?? undefined,
    categoryId: sp.get("categoryId") ?? undefined,
    status: sp.get("status") ?? undefined,
    featured: sp.get("featured") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const { page, pageSize, q, categoryId, status, featured } = parsed.data;

  const where: Prisma.MemberWhereInput = {};
  if (q) {
    where.OR = [
      { name: { contains: q } },
      { businessName: { contains: q } },
      { memberCode: { contains: q } },
    ];
  }
  if (categoryId !== undefined) where.categoryId = categoryId;
  if (status !== undefined) where.status = status;
  if (featured !== undefined) where.isFeatured = featured;

  const [total, rows] = await Promise.all([
    db.member.count({ where }),
    db.member.findMany({
      where,
      orderBy: { memberCode: "asc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        category: { select: { nameBn: true } },
        _count: { select: { committeeLinks: true } },
      },
    }),
  ]);

  return NextResponse.json({
    members: rows.map((row) => ({
      id: row.id,
      memberCode: row.memberCode,
      name: row.name,
      businessName: row.businessName,
      businessType: row.businessType,
      categoryId: row.categoryId,
      categoryNameBn: row.category.nameBn,
      businessAddress: row.businessAddress,
      phone: row.phone,
      whatsapp: row.whatsapp,
      description: row.description,
      photoPath: row.photoPath,
      businessPhotoPath: row.businessPhotoPath,
      status: row.status,
      isFeatured: row.isFeatured,
      showPhone: row.showPhone,
      showWhatsapp: row.showWhatsapp,
      showAddress: row.showAddress,
      committeeLinkCount: row._count.committeeLinks,
      createdAt: row.createdAt.toISOString(),
    })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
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

  const parsed = memberCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const category = await db.memberCategory.findUnique({ where: { id: parsed.data.categoryId } });
  if (!category) {
    return NextResponse.json({ error: "নির্বাচিত ক্যাটাগরি খুঁজে পাওয়া যায়নি — আবার নির্বাচন করুন।" }, { status: 400 });
  }

  const memberCode = await nextMemberCode();
  const d = parsed.data;
  const created = await db.member.create({
    data: {
      memberCode,
      name: d.name,
      businessName: d.businessName || null,
      businessType: d.businessType || null,
      categoryId: d.categoryId,
      businessAddress: d.businessAddress || null,
      phone: d.phone || null,
      whatsapp: d.whatsapp || null,
      description: d.description || null,
      photoPath: d.photoPath || null,
      businessPhotoPath: d.businessPhotoPath || null,
      status: d.status,
      isFeatured: d.isFeatured,
      showPhone: d.showPhone,
      showWhatsapp: d.showWhatsapp,
      showAddress: d.showAddress,
    },
  });

  revalidatePath("/members");
  revalidatePath("/");

  await logActivity({
    userId: session.uid,
    action: "MEMBER_CREATE",
    entityType: "member",
    entityId: created.id,
    description: `${session.name} নতুন সদস্য যোগ করেছেন — ${memberCode} "${created.name}"`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, member: { id: created.id, memberCode } }, { status: 201 });
}
