import { can } from "@/lib/rbac";
import { getSession } from "@/lib/auth";
import { NoAccess } from "@/components/admin/NoAccess";
import { CommitteePositionsView } from "@/components/admin/CommitteePositionsView";

export const metadata = { title: "পদের তালিকা | প্রশাসক প্যানেল" };

export default async function AdminCommitteePositionsPage() {
  const session = await getSession();
  if (!session || !can(session.role, "committees")) return <NoAccess capabilityLabel="কমিটি ব্যবস্থাপনা" />;

  return <CommitteePositionsView />;
}
