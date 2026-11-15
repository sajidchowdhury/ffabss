import { can } from "@/lib/rbac";
import { getSession } from "@/lib/auth";
import { NoAccess } from "@/components/admin/NoAccess";
import { CommitteeView } from "@/components/admin/CommitteeView";

export const metadata = { title: "পূর্ববর্তী কমিটি | প্রশাসক প্যানেল" };

export default async function AdminFormerCommitteePage() {
  const session = await getSession();
  if (!session || !can(session.role, "committees")) return <NoAccess capabilityLabel="কমিটি ব্যবস্থাপনা" />;

  return <CommitteeView scope="former" />;
}
