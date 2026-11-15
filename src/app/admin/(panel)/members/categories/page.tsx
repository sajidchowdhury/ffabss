import { can } from "@/lib/rbac";
import { getSession } from "@/lib/auth";
import { NoAccess } from "@/components/admin/NoAccess";
import { MemberCategoriesView } from "@/components/admin/MemberCategoriesView";

export const metadata = { title: "সদস্য ক্যাটাগরি | প্রশাসক প্যানেল" };

export default async function AdminMemberCategoriesPage() {
  const session = await getSession();
  if (!session || !can(session.role, "members")) return <NoAccess capabilityLabel="সদস্য ব্যবস্থাপনা" />;

  return <MemberCategoriesView />;
}
