/**
 * /api/admin/complaints — §S12-b complaint list.
 * GET — paginated table with search (tracking ID / name / phone / business /
 *       description), status + category filters and a date range. Returns
 *       per-status counts for the filter chips.
 * Capability: complaints. Complaints are never hard-deleted — CLOSED is the
 * terminal record-keeping state, and content is never publicly listable.
 */
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { firstZodError, complaintsQuerySchema, COMPLAINT_STATUSES } from "@/lib/validation";
import { toEnDigits } from "@/lib/bangla";

export const runtime = "nodejs";

/** "YYYY-MM-DD" → local start/end-of-day, otherwise parsed as-is. */
function parseDateBound(value: string, endOfDay: boolean): Date | undefined {
  const raw = value.trim();
  if (!raw) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return new Date(`${raw}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}`);
  }
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export async function GET(req: NextRequest) {
  const guard = await requireRole("complaints");
  if (!guard.ok) return guard.response;

  const sp = req.nextUrl.searchParams;
  const parsed = complaintsQuerySchema.safeParse({
    page: sp.get("page") ?? undefined,
    pageSize: sp.get("pageSize") ?? undefined,
    q: sp.get("q") ?? undefined,
    categoryId: sp.get("categoryId") ?? undefined,
    status: sp.get("status") ?? undefined,
    dateFrom: sp.get("dateFrom") ?? undefined,
    dateTo: sp.get("dateTo") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const { page, pageSize, q, categoryId, status } = parsed.data;
  const dateFrom = parseDateBound(parsed.data.dateFrom ?? "", false);
  const dateTo = parseDateBound(parsed.data.dateTo ?? "", true);

  const where: Record<string, unknown> = {};
  if (q) {
    const phoneDigits = toEnDigits(q).replace(/\D/g, "");
    const whereOr: Record<string, unknown>[] = [
      { trackingId: { contains: q } },
      { name: { contains: q } },
      { businessName: { contains: q } },
      { description: { contains: q } },
    ];
    if (phoneDigits) whereOr.push({ phone: { contains: phoneDigits } });
    where.OR = whereOr;
  }
  if (categoryId !== undefined) where.categoryId = categoryId;
  if (status !== undefined) where.status = status;
  if (dateFrom || dateTo) {
    where.createdAt = {
      ...(dateFrom ? { gte: dateFrom } : {}),
      ...(dateTo ? { lte: dateTo } : {}),
    };
  }

  const [total, statusGroups, rows] = await Promise.all([
    db.complaint.count({ where }),
    db.complaint.groupBy({ by: ["status"], _count: { _all: true } }),
    db.complaint.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        category: { select: { nameBn: true } },
        assignedTo: { select: { name: true } },
      },
    }),
  ]);

  const counts = Object.fromEntries(COMPLAINT_STATUSES.map((s) => [s, 0])) as Record<string, number>;
  let grandTotal = 0;
  for (const group of statusGroups) {
    counts[group.status] = group._count._all;
    grandTotal += group._count._all;
  }

  return NextResponse.json({
    complaints: rows.map((row) => ({
      id: row.id,
      trackingId: row.trackingId,
      name: row.name,
      phone: row.phone,
      businessName: row.businessName,
      categoryNameBn: row.category.nameBn,
      categoryId: row.categoryId,
      status: row.status,
      assignedToName: row.assignedTo?.name ?? null,
      hasAttachment: Boolean(row.attachmentPath),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
    total,
    counts,
    grandTotal,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
}
