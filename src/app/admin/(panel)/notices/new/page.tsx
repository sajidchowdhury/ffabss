import { can } from "@/lib/rbac";
import { getSession } from "@/lib/auth";
import { NoAccess } from "@/components/admin/NoAccess";
import { NoticeForm, EMPTY_NOTICE } from "@/components/admin/NoticeForm";
import { db } from "@/lib/db";

export const metadata = { title: "নতুন নোটিশ | প্রশাসক প্যানেল" };

export default async function AdminNoticeNewPage() {
  const session = await getSession();
  if (!session || !can(session.role, "notices")) return <NoAccess capabilityLabel="নোটিশ ব্যবস্থাপনা" />;

  const categories = await db.noticeCategory.findMany({
    orderBy: { sortOrder: "asc" },
    select: { id: true, nameBn: true },
  });

  return <NoticeForm mode="create" initial={EMPTY_NOTICE} categories={categories} />;
}
