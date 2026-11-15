import { can } from "@/lib/rbac";
import { getSession } from "@/lib/auth";
import { NoAccess } from "@/components/admin/NoAccess";
import { AboutView } from "@/components/admin/AboutView";

export const metadata = { title: "আমাদের সম্পর্কে | প্রশাসক প্যানেল" };

export default async function AdminAboutPage() {
  const session = await getSession();
  if (!session || !can(session.role, "about")) return <NoAccess capabilityLabel="আমাদের সম্পর্কে" />;

  return <AboutView />;
}
