/**
 * GET /api/admin/activity-logs — §5.2 (Admin+). Paginated, filterable by
 * action and free-text search on description.
 */
import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { firstZodError, logsQuerySchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const guard = await requireRole("logs");
  if (!guard.ok) return guard.response;

  const params = Object.fromEntries(req.nextUrl.searchParams.entries());
  const parsed = logsQuerySchema.safeParse(params);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const { page, pageSize, action, q } = parsed.data;
  const where: Prisma.ActivityLogWhereInput = {};
  if (action) where.action = action;
  if (q) where.description = { contains: q };

  const [items, total] = await Promise.all([
    db.activityLog.findMany({
      where,
      orderBy: { id: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        action: true,
        entityType: true,
        description: true,
        ipAddress: true,
        createdAt: true,
        user: { select: { name: true } },
      },
    }),
    db.activityLog.count({ where }),
  ]);

  return NextResponse.json({
    items: items.map((item) => ({ ...item, userName: item.user?.name ?? null, user: undefined })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
}
