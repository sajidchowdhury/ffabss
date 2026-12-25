import { getSession } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { NoAccess } from "@/components/admin/NoAccess";

/**
 * Capability guard for every /admin/accounts page. The parent panel layout
 * already redirects unauthenticated users to /admin/login.
 */
export default async function AccountsLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session || !can(session.role, "accounts")) {
    return <NoAccess capabilityLabel="হিসাবরক্ষণ" />;
  }
  return <>{children}</>;
}
