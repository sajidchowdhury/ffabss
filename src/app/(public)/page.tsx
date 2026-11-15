/**
 * Public homepage (§S5+§S6) — fully DB-driven. Sections render in the
 * admin-defined order, honoring isEnabled toggles. Preview data (leader
 * messages, committee, featured members, notices) is fetched only when its
 * section is enabled; sections without resolvable content render nothing.
 */
import {
  getActiveLeaderMessage,
  getCommitteePreview,
  getFeaturedMembers,
  getHomepageSections,
  getHomeStats,
  getLatestNotices,
  type CommitteePreviewData,
  type FeaturedMemberData,
  type LeaderMessageData,
  type NoticePreviewData,
} from "@/lib/homepage";
import { getSettings } from "@/lib/settings";
import { buildPageMetadata, SITE_URL } from "@/lib/seo";
import { HeroSection } from "@/components/home/hero-section";
import { OverviewSection } from "@/components/home/overview-section";
import { StatsSection } from "@/components/home/stats-section";
import { ValuesSection } from "@/components/home/values-section";
import { LeaderMessageSection } from "@/components/home/leader-message-section";
import { CommitteePreview } from "@/components/home/committee-preview";
import { FeaturedMembers } from "@/components/home/featured-members";
import { NoticesPreview } from "@/components/home/notices-preview";
import { CtaSection } from "@/components/home/cta-section";

// Section control must take effect the moment an admin saves.
export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return buildPageMetadata({ path: "/" });
}

function cfgNum(config: Record<string, unknown>, key: string, fallback: number): number {
  const value = config[key];
  return typeof value === "number" && Number.isFinite(value) && value >= 1 ? value : fallback;
}

export default async function HomePage() {
  const [sections, stats, settings] = await Promise.all([getHomepageSections(), getHomeStats(), getSettings()]);

  const enabled = new Set(sections.map((s) => s.key));
  const section = (key: string) => sections.find((s) => s.key === key)?.config ?? {};

  // Preview data — fetched only for enabled sections (performance pass §S6.3).
  const [presidentMessage, gsMessage, committeePreview, featuredMembers, latestNotices] = await Promise.all([
    enabled.has("president_message") ? getActiveLeaderMessage("PRESIDENT") : Promise.resolve(null),
    enabled.has("gs_message") ? getActiveLeaderMessage("GENERAL_SECRETARY") : Promise.resolve(null),
    enabled.has("committee_preview")
      ? getCommitteePreview(cfgNum(section("committee_preview"), "limit", 4))
      : Promise.resolve(null as CommitteePreviewData | null),
    enabled.has("featured_members")
      ? getFeaturedMembers(cfgNum(section("featured_members"), "limit", 4))
      : Promise.resolve([] as FeaturedMemberData[]),
    enabled.has("notices_preview")
      ? getLatestNotices(cfgNum(section("notices_preview"), "limit", 3))
      : Promise.resolve([] as NoticePreviewData[]),
  ]);

  // JSON-LD Organization (§10) — cooperative/NGO identity for search engines.
  const orgName = settings.site_name_bn?.trim() || "ফল আড়তদার ব্যবসায়ী সমবায় সমিতি";
  const orgJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": ["NGO", "Organization"],
    name: orgName,
    alternateName: settings.short_name?.trim() || "FABSS",
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}${settings.logo_path?.trim() || "/images/logo.jpg"}`,
    description:
      settings.seo_description?.trim() ||
      settings.tagline_bn?.trim() ||
      "ফল ব্যবসায়ীদের অধিকার, মর্যাদা ও পারস্পরিক সহযোগিতা নিশ্চিত করতে আমরা একসঙ্গে কাজ করছি।",
  };
  if (settings.established_year?.trim()) orgJsonLd.foundingDate = settings.established_year.trim();
  if (settings.address_bn?.trim()) orgJsonLd.address = { "@type": "PostalAddress", streetAddress: settings.address_bn.trim(), addressCountry: "BD" };
  if (settings.phone?.trim()) orgJsonLd.telephone = settings.phone.trim();
  if (settings.email?.trim()) orgJsonLd.email = settings.email.trim();
  const sameAs = [settings.facebook_url?.trim(), settings.youtube_url?.trim()].filter(Boolean);
  if (sameAs.length > 0) orgJsonLd.sameAs = sameAs;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd).replace(/</g, "\\u003c") }}
      />
      {sections.map((current) => {
        switch (current.key) {
          case "hero":
            return <HeroSection key={current.key} config={current.config} />;
          case "overview":
            return (
              <OverviewSection
                key={current.key}
                config={current.config}
                settings={settings}
                memberCount={stats.members}
              />
            );
          case "stats":
            return <StatsSection key={current.key} config={current.config} stats={stats} settings={settings} />;
          case "mission_vision":
            return <ValuesSection key={current.key} config={current.config} />;
          case "president_message":
            return presidentMessage ? (
              <LeaderMessageSection
                key={current.key}
                heading={typeof current.config.heading === "string" && current.config.heading ? current.config.heading : "সভাপতির বাণী"}
                message={presidentMessage}
                positionLabel="সভাপতি"
                tinted
              />
            ) : null;
          case "gs_message":
            return gsMessage ? (
              <LeaderMessageSection
                key={current.key}
                heading={typeof current.config.heading === "string" && current.config.heading ? current.config.heading : "সাধারণ সম্পাদকের বাণী"}
                message={gsMessage}
                positionLabel="সাধারণ সম্পাদক"
                tinted={false}
              />
            ) : null;
          case "committee_preview":
            return committeePreview ? <CommitteePreview key={current.key} config={current.config} data={committeePreview} /> : null;
          case "featured_members":
            return featuredMembers.length > 0 ? <FeaturedMembers key={current.key} config={current.config} members={featuredMembers} /> : null;
          case "notices_preview":
            return latestNotices.length > 0 ? <NoticesPreview key={current.key} config={current.config} notices={latestNotices} /> : null;
          case "cta":
            return <CtaSection key={current.key} config={current.config} />;
          default:
            return null;
        }
      })}
    </>
  );
}
