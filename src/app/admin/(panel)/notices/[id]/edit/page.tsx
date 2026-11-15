import { can } from "@/lib/rbac";
import { getSession } from "@/lib/auth";
import { NoAccess } from "@/components/admin/NoAccess";
import { NoticeForm, type NoticeFormInitial } from "@/components/admin/NoticeForm";
import { db } from "@/lib/db";

export const metadata = { title: "নোটিশ সম্পাদনা | প্রশাসক প্যানেল" };

export default async function AdminNoticeEditPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || !can(session.role, "notices")) return <NoAccess capabilityLabel="নোটিশ ব্যবস্থাপনা" />;

  const { id } = await params;
  const noticeId = Number(id);
  if (!Number.isInteger(noticeId) || noticeId <= 0) {
    return <NoAccess capabilityLabel="নোটিশ ব্যবস্থাপনা" />;
  }

  const [notice, categories] = await Promise.all([
    db.notice.findUnique({
      where: { id: noticeId },
      include: { attachments: { orderBy: { id: "asc" } } },
    }),
    db.noticeCategory.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, nameBn: true } }),
  ]);

  if (!notice) {
    return <NoAccess capabilityLabel="নোটিশ ব্যবস্থাপনা" />;
  }

  const initial: NoticeFormInitial = {
    id: notice.id,
    titleBn: notice.titleBn,
    slug: notice.slug,
    categoryId: String(notice.categoryId),
    excerpt: notice.excerpt ?? "",
    content: notice.content,
    status: notice.status as NoticeFormInitial["status"],
    isPinned: notice.isPinned,
    isImportant: notice.isImportant,
    publishAt: notice.publishAt?.toISOString() ?? null,
    attachments: notice.attachments.map((a) => ({
      id: a.id,
      filePath: a.filePath,
      originalName: a.originalName,
      mimeType: a.mimeType,
      size: a.size,
    })),
  };

  return <NoticeForm mode="edit" initial={initial} categories={categories} />;
}
