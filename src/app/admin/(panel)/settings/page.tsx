import { can } from "@/lib/rbac";
import { getSession } from "@/lib/auth";
import { NoAccess } from "@/components/admin/NoAccess";
import { SettingsView } from "@/components/admin/SettingsView";

export const metadata = { title: "সেটিংস | প্রশাসক প্যানেল" };

export default async function AdminSettingsPage() {
  const session = await getSession();
  if (!session || !can(session.role, "settings")) return <NoAccess capabilityLabel="সেটিংস" />;

  return <SettingsView />;
}
