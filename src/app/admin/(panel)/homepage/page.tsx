import { can } from "@/lib/rbac";
import { getSession } from "@/lib/auth";
import { NoAccess } from "@/components/admin/NoAccess";
import { HomepageView } from "@/components/admin/HomepageView";

export const metadata = { title: "হোমপেজ সেকশন | প্রশাসক প্যানেল" };

export default async function AdminHomepagePage() {
  const session = await getSession();
  if (!session || !can(session.role, "homepage")) return <NoAccess capabilityLabel="হোমপেজ সেকশন" />;

  return <HomepageView />;
}
