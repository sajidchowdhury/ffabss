import { can } from "@/lib/rbac";
import { getSession } from "@/lib/auth";
import { NoAccess } from "@/components/admin/NoAccess";
import { MemberImportExportView } from "@/components/admin/MemberImportExportView";

export const metadata = { title: "ইমপোর্ট / এক্সপোর্ট | প্রশাসক প্যানেল" };

export default async function AdminMemberImportPage() {
  const session = await getSession();
  if (!session || !can(session.role, "members")) return <NoAccess capabilityLabel="সদস্য ব্যবস্থাপনা" />;

  return <MemberImportExportView />;
}
