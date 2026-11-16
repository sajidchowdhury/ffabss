/**
 * Public notice board helpers — §S11-b / §S11-a task 3.
 *
 * Scheduled-publisher gate: every public query returns only
 * `status = PUBLISHED AND publishAt <= now()` — a scheduled notice appears
 * on the public site exactly after its publishAt moment, with no cron
 * needed (pages are force-dynamic, so each request re-evaluates).
 */
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export const PUBLIC_NOTICE_PAGE_SIZE = 9;

// ─── Types ─────────────────────────────────────────────────────────────────

export type PublicNoticeCategory = {
  id: number;
  nameBn: string;
  noticeCount: number;
};

export type PublicNoticeListItem = {
  id: number;
  slug: string;
  titleBn: string;
  excerpt: string | null;
  categoryNameBn: string;
  isPinned: boolean;
  isImportant: boolean;
  /** publishAt when scheduled, otherwise createdAt — displayed date. */
  date: Date;
};

export type PublicNoticesResult = {
  notices: PublicNoticeListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type PublicNoticeAttachment = {
  id: number;
  filePath: string;
  originalName: string;
  mimeType: string;
  size: number;
};

export type PublicNoticeDetail = {
  id: number;
  slug: string;
  titleBn: string;
  excerpt: string | null;
  content: string;
  categoryId: number;
  categoryNameBn: string;
  isPinned: boolean;
  isImportant: boolean;
  views: number;
  date: Date;
  attachments: PublicNoticeAttachment[];
};

/**
 * The public visibility gate (§S11): PUBLISHED and live. A null publishAt
 * goes live immediately (S11 admin semantic), a future date stays scheduled.
 */
export function publishedNowWhere(): Prisma.NoticeWhereInput {
  return {
    status: "PUBLISHED",
    OR: [{ publishAt: null }, { publishAt: { lte: new Date() } }],
  };
}

// ─── Category chips (published counts) ─────────────────────────────────────

export async function getPublicNoticeCategories(): Promise<PublicNoticeCategory[]> {
  const categories = await db.noticeCategory.findMany({
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      nameBn: true,
      _count: { select: { notices: { where: publishedNowWhere() } } },
    },
  });
  return categories.map((category) => ({
    id: category.id,
    nameBn: category.nameBn,
    noticeCount: category._count.notices,
  }));
}

export async function countPublishedNotices(): Promise<number> {
  return db.notice.count({ where: publishedNowWhere() });
}

// ─── Board search + pagination (pinned first, then newest) ─────────────────

export type PublicNoticesQuery = {
  q?: string;
  categoryId?: number;
  page: number;
  pageSize?: number;
};

export async function getPublicNotices({
  q,
  categoryId,
  page,
  pageSize = PUBLIC_NOTICE_PAGE_SIZE,
}: PublicNoticesQuery): Promise<PublicNoticesResult> {
  const where: Prisma.NoticeWhereInput = publishedNowWhere();

  const term = q?.trim().slice(0, 120);
  if (term) {
    where.OR = [
      { titleBn: { contains: term } },
      { excerpt: { contains: term } },
      { content: { contains: term } },
    ];
  }
  if (categoryId !== undefined && Number.isFinite(categoryId) && categoryId > 0) {
    where.categoryId = categoryId;
  }

  const safePageSize = Math.min(Math.max(pageSize, 1), 50);
  const [total, rows] = await Promise.all([
    db.notice.count({ where }),
    db.notice.findMany({
      where,
      orderBy: [{ isPinned: "desc" }, { publishAt: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * safePageSize,
      take: safePageSize,
      select: {
        id: true,
        slug: true,
        titleBn: true,
        excerpt: true,
        isPinned: true,
        isImportant: true,
        publishAt: true,
        createdAt: true,
        category: { select: { nameBn: true } },
      },
    }),
  ]);

  return {
    notices: rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      titleBn: row.titleBn,
      excerpt: row.excerpt,
      categoryNameBn: row.category.nameBn,
      isPinned: row.isPinned,
      isImportant: row.isImportant,
      date: row.publishAt ?? row.createdAt,
    })),
    total,
    page,
    pageSize: safePageSize,
    totalPages: Math.max(1, Math.ceil(total / safePageSize)),
  };
}

// ─── Single notice (full detail, attachments) ──────────────────────────────

/** Unknown slug, drafts, archived or yet-to-publish notices resolve to null. */
export async function getPublicNoticeBySlug(slug: string): Promise<PublicNoticeDetail | null> {
  if (!slug || slug.length > 220) return null;

  const row = await db.notice.findFirst({
    where: { slug, ...publishedNowWhere() },
    select: {
      id: true,
      slug: true,
      titleBn: true,
      excerpt: true,
      content: true,
      categoryId: true,
      isPinned: true,
      isImportant: true,
      views: true,
      publishAt: true,
      createdAt: true,
      category: { select: { nameBn: true } },
      attachments: {
        orderBy: { id: "asc" },
        select: { id: true, filePath: true, originalName: true, mimeType: true, size: true },
      },
    },
  });
  if (!row) return null;

  return {
    id: row.id,
    slug: row.slug,
    titleBn: row.titleBn,
    excerpt: row.excerpt,
    content: row.content,
    categoryId: row.categoryId,
    categoryNameBn: row.category.nameBn,
    isPinned: row.isPinned,
    isImportant: row.isImportant,
    views: row.views,
    date: row.publishAt ?? row.createdAt,
    attachments: row.attachments,
  };
}

/** Related notices: newest published in the same category, excluding self. */
export async function getRelatedNotices(
  categoryId: number,
  excludeId: number,
  limit = 3,
): Promise<PublicNoticeListItem[]> {
  const rows = await db.notice.findMany({
    where: { ...publishedNowWhere(), categoryId, id: { not: excludeId } },
    orderBy: [{ isPinned: "desc" }, { publishAt: "desc" }, { createdAt: "desc" }],
    take: limit,
    select: {
      id: true,
      slug: true,
      titleBn: true,
      excerpt: true,
      isPinned: true,
      isImportant: true,
      publishAt: true,
      createdAt: true,
      category: { select: { nameBn: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    titleBn: row.titleBn,
    excerpt: row.excerpt,
    categoryNameBn: row.category.nameBn,
    isPinned: row.isPinned,
    isImportant: row.isImportant,
    date: row.publishAt ?? row.createdAt,
  }));
}
