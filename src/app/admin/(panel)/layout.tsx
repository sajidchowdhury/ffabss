import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { SITE_NAME_BN, SITE_SHORT_NAME } from "@/lib/site-defaults";
import { AdminShell } from "@/components/admin/AdminShell";

export const metadata: Metadata = {
  title: "প্রশাসক প্যানেল",
  robots: { index: false, follow: false },
};

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) {
    redirect("/admin/login?next=/admin");
  }

  // Settings-driven admin chrome (সেটিংস → সাধারণ). Falls back to the brand
  // constants when the settings table is briefly unavailable so the panel
  // keeps rendering.
  let shortName = SITE_SHORT_NAME;
  let siteNameBn = SITE_NAME_BN;
  try {
    const s = await getSettings();
    shortName = s.short_name?.trim() || SITE_SHORT_NAME;
    siteNameBn = s.site_name_bn?.trim() || SITE_NAME_BN;
  } catch {
    // settings read failed — constants above are the safe fallback
  }

  return (
    <AdminShell user={{ name: session.name, email: session.email, role: session.role }} shortName={shortName} siteNameBn={siteNameBn}>
      {children}
    </AdminShell>
  );
}
