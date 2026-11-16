/**
 * /api/admin/notices — §S11-a notice board management.
 * GET  — paginated list with search (title/excerpt/content), category and
 *        status filters. Ordering: pinned first, then newest.
 * POST — create a notice. Slug is generated server-side from the title when
 *        omitted (Bengali titles fall back to a generated digest, §S11).
 *        Status PUBLISHED without publishAt publishes immediately.
 * Capability: notices. Activity-logged; public /notices revalidated.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { firstZodError, noticeCreateSchema, noticesQuerySchema, generateNoticeSlug } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";
import { sanitizeRichText } from "@/lib/sanitize";

export const runtime = "nodejs";

function revalidateNotice(slug: string) {
  revalidatePath("/notices");
  revalidatePath(`/notices/${slug}`);
  revalidatePath("/");
}

/**
 * Verify attachment files were really uploaded through the secured upload
 * route (media row must exist under notices/) — the client cannot register
 * arbitrary paths. Returns server-trusted mimeType/size per attachment.
 */
async function resolveAttachments(
  items: { filePath: string; originalName: string }[],
): Promise<{ ok: true; rows: { filePath: string; originalName: string; mimeType: string; size: number }[] } | { ok: false; error: string }> {
  const rows: { filePath: string; originalName: string; mimeType: string; size: number }[] = [];
  for (const item of items) {
    const filename = item.filePath.split("/").pop() ?? "";
    const media = await db.media.findFirst({
      where: { folder: "notices", filename },
      select: { mimeType: true, size: true },
    });
    if (!media) {
      return { ok: false, error: `অ্যাটাচমেন্ট "${item.originalName}" খুঁজে পাওয়া যায়নি — আবার আপলোড করুন।` };
    }
    rows.push({ filePath: item.filePath, originalName: item.originalName, mimeType: media.mimeType, size: media.size });
  }
  return { ok: true, rows };
}

/** Find a unique slug, appending -2, -3… when taken. */
async function uniqueSlug(base: string, ignoreId?: number): Promise<string> {
  let candidate = base;
  for (let i = 2; i <= 50; i += 1) {
    const existing = await db.notice.findUnique({ where: { slug: candidate }, select: { id: true } });
    if (!existing || existing.id === ignoreId) return candidate;
    candidate = `${base}-${i}`;
  }
  return `${base}-${Date.now().toString(36)}`;
}

export async function GET(req: NextRequest) {
  const guard = await requireRole("notices");
  if (!guard.ok) return guard.response;

  const sp = req.nextUrl.searchParams;
  const parsed = noticesQuerySchema.safeParse({
    page: sp.get("page") ?? undefined,
    pageSize: sp.get("pageSize") ?? undefined,
    q: sp.get("q") ?? undefined,
    categoryId: sp.get("categoryId") ?? undefined,
    status: sp.get("status") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const { page, pageSize, q, categoryId, status } = parsed.data;

  const where: Record<string, unknown> = {};
  if (q) {
    where.OR = [
      { titleBn: { contains: q } },
      { excerpt: { contains: q } },
      { content: { contains: q } },
    ];
  }
  if (categoryId !== undefined) where.categoryId = categoryId;
  if (status !== undefined) where.status = status;

  const [total, rows] = await Promise.all([
    db.notice.count({ where }),
    db.notice.findMany({
      where,
      orderBy: [{ isPinned: "desc" }, { publishAt: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        category: { select: { nameBn: true } },
        _count: { select: { attachments: true } },
      },
    }),
  ]);

  return NextResponse.json({
    notices: rows.map((row) => ({
      id: row.id,
      titleBn: row.titleBn,
      slug: row.slug,
      categoryId: row.categoryId,
      categoryNameBn: row.category.nameBn,
      excerpt: row.excerpt,
      status: row.status,
      isPinned: row.isPinned,
      isImportant: row.isImportant,
      publishAt: row.publishAt?.toISOString() ?? null,
      views: row.views,
      attachmentCount: row._count.attachments,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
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

  const parsed = noticeCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }
  const d = parsed.data;

  const category = await db.noticeCategory.findUnique({ where: { id: d.categoryId } });
  if (!category) {
    return NextResponse.json({ error: "নির্বাচিত ক্যাটাগরি খুঁজে পাওয়া যায়নি — আবার নির্বাচন করুন।" }, { status: 400 });
  }

  const attachments = await resolveAttachments(d.attachments);
  if (!attachments.ok) {
    return NextResponse.json({ error: attachments.error }, { status: 400 });
  }

  const slug = await uniqueSlug(d.slug ? d.slug : generateNoticeSlug(d.titleBn));

  // Scheduled publishing: PUBLISHED without a date goes live immediately;
  // a future date schedules it (the public gate shows it exactly after).
  const publishAt =
    d.status === "PUBLISHED" ? (d.publishAt ? new Date(d.publishAt) : new Date()) : d.publishAt ? new Date(d.publishAt) : null;

  const created = await db.notice.create({
    data: {
      titleBn: d.titleBn,
      slug,
      categoryId: d.categoryId,
      excerpt: d.excerpt || null,
      content: sanitizeRichText(d.content),
      status: d.status,
      isPinned: d.isPinned,
      isImportant: d.isImportant,
      publishAt,
      attachments: attachments.rows.length > 0 ? { create: attachments.rows } : undefined,
    },
    select: { id: true, slug: true },
  });

  revalidateNotice(created.slug);

  await logActivity({
    userId: session.uid,
    action: "NOTICE_CREATE",
    entityType: "notice",
    entityId: created.id,
    description: `${session.name} নতুন নোটিশ তৈরি করেছেন — "${d.titleBn}"`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true, notice: { id: created.id, slug: created.slug } }, { status: 201 });
}
