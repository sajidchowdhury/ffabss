import type { Metadata } from "next";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { getPublicSiteConfig } from "@/lib/settings";

// Settings-driven chrome must always reflect the latest admin changes.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await getPublicSiteConfig();
  return {
    title: {
      default: cfg.seoTitle,
      template: `%s | ${cfg.nameBn}`,
    },
    description: cfg.seoDescription,
    icons: { icon: cfg.logoPath },
    openGraph: {
      type: "website",
      locale: "bn_BD",
      siteName: cfg.nameBn,
      title: cfg.seoTitle,
      description: cfg.seoDescription,
      images: [{ url: cfg.ogImage }],
    },
  };
}

/** Public site shell: sticky header, flex-1 main, sticky-bottom footer — all branding from site settings. */
export default async function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cfg = await getPublicSiteConfig();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-gold focus:px-4 focus:py-2 focus:font-medium focus:text-[#241B02]"
      >
        মূল কন্টেন্টে যান
      </a>
      <SiteHeader nameBn={cfg.nameBn} shortName={cfg.shortName} logoPath={cfg.logoPath} />
      {/* tabIndex=-1 lets the skip link move real keyboard focus to main content */}
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <SiteFooter config={cfg} />
    </div>
  );
}
