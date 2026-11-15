import { can } from "@/lib/rbac";
import { getSession } from "@/lib/auth";
import { NoAccess } from "@/components/admin/NoAccess";
import { MembersView } from "@/components/admin/MembersView";

export const metadata = { title: "নতুন সদস্য | প্রশাসক প্যানেল" };

export default async function AdminMemberNewPage() {
  const session = await getSession();
  if (!session || !can(session.role, "members")) return <NoAccess capabilityLabel="সদস্য ব্যবস্থাপনা" />;

  return <MembersView autoOpenCreate />;
}
