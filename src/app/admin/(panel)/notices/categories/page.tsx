import { can } from "@/lib/rbac";
import { getSession } from "@/lib/auth";
import { NoAccess } from "@/components/admin/NoAccess";
import { NoticeCategoriesView } from "@/components/admin/NoticeCategoriesView";

export const metadata = { title: "নোটিশ ক্যাটাগরি | প্রশাসক প্যানেল" };

export default async function AdminNoticeCategoriesPage() {
  const session = await getSession();
  if (!session || !can(session.role, "notices")) return <NoAccess capabilityLabel="নোটিশ ব্যবস্থাপনা" />;

  return <NoticeCategoriesView />;
}
