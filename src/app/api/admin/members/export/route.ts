/**
 * /api/admin/members/export — §S9 export of the current list filter.
 * GET ?q&categoryId&status&featured&format=csv|xlsx — same filters as the
 * member table; exports every matching row (capped at 5000) with memberCode
 * plus all import columns, so an export round-trips through the importer.
 * Capability: members. Activity-logged.
 */
import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { firstZodError, membersQuerySchema } from "@/lib/validation";
import { IMPORT_FIELD_LABELS_BN, IMPORT_FIELD_KEYS } from "@/lib/members";
import { getClientIp, logActivity } from "@/lib/activity";

export const runtime = "nodejs";

const EXPORT_CAP = 5000;

export async function GET(req: NextRequest) {
  const guard = await requireRole("members");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const sp = req.nextUrl.searchParams;
  const parsed = membersQuerySchema.safeParse({
    q: sp.get("q") ?? undefined,
    categoryId: sp.get("categoryId") ?? undefined,
    status: sp.get("status") ?? undefined,
    featured: sp.get("featured") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const { q, categoryId, status, featured } = parsed.data;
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

  const members = await db.member.findMany({
    where,
    orderBy: { memberCode: "asc" },
    take: EXPORT_CAP,
    include: { category: { select: { nameBn: true } } },
  });

  const headerLabels = ["সদস্য কোড", ...IMPORT_FIELD_KEYS.map((key) => IMPORT_FIELD_LABELS_BN[key])];
  const rows = members.map((m) => [
    m.memberCode,
    m.name,
    m.businessName ?? "",
    m.businessType ?? "",
    m.category.nameBn,
    m.businessAddress ?? "",
    m.phone ?? "",
    m.whatsapp ?? "",
    m.description ?? "",
    m.status === "ACTIVE" ? "সক্রিয়" : "নিষ্ক্রিয়",
    m.isFeatured ? "হ্যাঁ" : "না",
  ]);

  const sheet = XLSX.utils.aoa_to_sheet([headerLabels, ...rows]);
  sheet["!cols"] = headerLabels.map(() => ({ wch: 18 }));
  const format = sp.get("format") === "xlsx" ? "xlsx" : "csv";

  const stamp = new Date().toISOString().slice(0, 10).replaceAll("-", "");

  await logActivity({
    userId: session.uid,
    action: "MEMBER_EXPORT",
    entityType: "member",
    description: `${session.name} ${members.length} জন সদস্যের তালিকা এক্সপোর্ট করেছেন (${format.toUpperCase()})`,
    ipAddress: getClientIp(req),
  });

  if (format === "csv") {
    const csv = "\uFEFF" + XLSX.utils.sheet_to_csv(sheet);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="fabss-members-export-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "সদস্য");
  const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="fabss-members-export-${stamp}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
