import { can } from "@/lib/rbac";
import { getSession } from "@/lib/auth";
import { NoAccess } from "@/components/admin/NoAccess";
import { NoticesView } from "@/components/admin/NoticesView";

export const metadata = { title: "সকল নোটিশ | প্রশাসক প্যানেল" };

export default async function AdminNoticesPage() {
  const session = await getSession();
  if (!session || !can(session.role, "notices")) return <NoAccess capabilityLabel="নোটিশ ব্যবস্থাপনা" />;

  return <NoticesView />;
}
