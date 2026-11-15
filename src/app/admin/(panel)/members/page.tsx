import { can } from "@/lib/rbac";
import { getSession } from "@/lib/auth";
import { NoAccess } from "@/components/admin/NoAccess";
import { MembersView } from "@/components/admin/MembersView";

export const metadata = { title: "সকল সদস্য | প্রশাসক প্যানেল" };

export default async function AdminMembersPage() {
  const session = await getSession();
  if (!session || !can(session.role, "members")) return <NoAccess capabilityLabel="সদস্য ব্যবস্থাপনা" />;

  return <MembersView />;
}
