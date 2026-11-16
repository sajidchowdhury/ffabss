/**
 * /api/admin/notices/[id] — §S11-a one-notice operations.
 * GET   — detail for the edit form (includes attachments).
 * PATCH — partial update: fields, status workflow (DRAFT → PUBLISHED →
 *         ARCHIVED, transitions allowed both ways for corrections),
 *         attachment add/remove. Notices are never hard-deleted — ARCHIVED
 *         is the terminal record-keeping state (§S11 acceptance).
 * Capability: notices. Activity-logged; public pages revalidated.
 */
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { firstZodError, noticePatchSchema, NOTICE_STATUS_LABELS_BN } from "@/lib/validation";
import { getClientIp, logActivity } from "@/lib/activity";
import { sanitizeRichText } from "@/lib/sanitize";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

async function resolveId(context: RouteContext): Promise<number | null> {
  const { id } = await context.params;
  const noticeId = Number(id);
  return Number.isInteger(noticeId) && noticeId > 0 ? noticeId : null;
}

function revalidateNotice(slug: string) {
  revalidatePath("/notices");
  revalidatePath(`/notices/${slug}`);
  revalidatePath("/");
}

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

export async function GET(_req: NextRequest, context: RouteContext) {
  const guard = await requireRole("notices");
  if (!guard.ok) return guard.response;

  const noticeId = await resolveId(context);
  if (!noticeId) {
    return NextResponse.json({ error: "নোটিশ পাওয়া যায়নি।" }, { status: 404 });
  }

  const notice = await db.notice.findUnique({
    where: { id: noticeId },
    include: {
      category: { select: { nameBn: true } },
      attachments: { orderBy: { id: "asc" } },
    },
  });
  if (!notice) {
    return NextResponse.json({ error: "নোটিশ পাওয়া যায়নি।" }, { status: 404 });
  }

  return NextResponse.json({
    notice: {
      id: notice.id,
      titleBn: notice.titleBn,
      slug: notice.slug,
      categoryId: notice.categoryId,
      categoryNameBn: notice.category.nameBn,
      excerpt: notice.excerpt,
      content: notice.content,
      status: notice.status,
      isPinned: notice.isPinned,
      isImportant: notice.isImportant,
      publishAt: notice.publishAt?.toISOString() ?? null,
      views: notice.views,
      createdAt: notice.createdAt.toISOString(),
      updatedAt: notice.updatedAt.toISOString(),
      attachments: notice.attachments.map((a) => ({
        id: a.id,
        filePath: a.filePath,
        originalName: a.originalName,
        mimeType: a.mimeType,
        size: a.size,
      })),
    },
  });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const guard = await requireRole("notices");
  if (!guard.ok) return guard.response;
  const { session } = guard;

  const noticeId = await resolveId(context);
  if (!noticeId) {
    return NextResponse.json({ error: "নোটিশ পাওয়া যায়নি।" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক নয়।" }, { status: 400 });
  }

  const parsed = noticePatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 });
  }
  const d = parsed.data;

  const existing = await db.notice.findUnique({ where: { id: noticeId }, select: { id: true, slug: true, status: true, publishAt: true } });
  if (!existing) {
    return NextResponse.json({ error: "নোটিশ পাওয়া যায়নি।" }, { status: 404 });
  }

  if (d.categoryId !== undefined) {
    const category = await db.noticeCategory.findUnique({ where: { id: d.categoryId } });
    if (!category) {
      return NextResponse.json({ error: "নির্বাচিত ক্যাটাগরি খুঁজে পাওয়া যায়নি — আবার নির্বাচন করুন।" }, { status: 400 });
    }
  }

  if (d.slug !== undefined && d.slug !== existing.slug) {
    const taken = await db.notice.findUnique({ where: { slug: d.slug }, select: { id: true } });
    if (taken && taken.id !== noticeId) {
      return NextResponse.json({ error: "এই স্লাগ আগে থেকেই ব্যবহৃত — অন্য একটি দিন।" }, { status: 400 });
    }
  }

  // Scheduled-publishing logic: publishing with no explicit date (and no
  // stored date) publishes immediately; "" clears a stored date.
  let publishAt: Date | null | undefined;
  if (d.publishAt !== undefined) {
    publishAt = d.publishAt === "" ? null : new Date(d.publishAt);
  }
  if (d.status === "PUBLISHED" && existing.status !== "PUBLISHED") {
    if (d.publishAt === undefined && !existing.publishAt) publishAt = new Date();
    else if (publishAt === undefined && existing.publishAt) publishAt = existing.publishAt;
  }

  const attachments = d.addAttachments ? await resolveAttachments(d.addAttachments) : { ok: true as const, rows: [] };
  if (!attachments.ok) {
    return NextResponse.json({ error: attachments.error }, { status: 400 });
  }

  const updated = await db.notice.update({
    where: { id: noticeId },
    data: {
      ...(d.titleBn !== undefined && { titleBn: d.titleBn }),
      ...(d.slug !== undefined && { slug: d.slug }),
      ...(d.categoryId !== undefined && { categoryId: d.categoryId }),
      ...(d.excerpt !== undefined && { excerpt: d.excerpt || null }),
      ...(d.content !== undefined && { content: sanitizeRichText(d.content) }),
      ...(d.status !== undefined && { status: d.status }),
      ...(d.isPinned !== undefined && { isPinned: d.isPinned }),
      ...(d.isImportant !== undefined && { isImportant: d.isImportant }),
      ...(publishAt !== undefined && { publishAt }),
      ...(attachments.rows.length > 0 && { attachments: { create: attachments.rows } }),
      ...(d.removeAttachmentIds !== undefined &&
        d.removeAttachmentIds.length > 0 && {
          attachments: { deleteMany: { noticeId, id: { in: d.removeAttachmentIds } } },
        }),
    },
    select: { slug: true, status: true },
  });

  revalidateNotice(existing.slug);
  if (updated.slug !== existing.slug) revalidateNotice(updated.slug);

  const statusChanged = d.status !== undefined && d.status !== existing.status;
  const statusNote = statusChanged ? ` (অবস্থা: ${NOTICE_STATUS_LABELS_BN[d.status as keyof typeof NOTICE_STATUS_LABELS_BN]})` : "";
  await logActivity({
    userId: session.uid,
    action: statusChanged ? "NOTICE_STATUS_CHANGE" : "NOTICE_UPDATE",
    entityType: "notice",
    entityId: noticeId,
    description: `${session.name} নোটিশ হালনাগাদ করেছেন — "${updated.slug}"${statusNote}`,
    ipAddress: getClientIp(req),
  });

  return NextResponse.json({ ok: true });
}
