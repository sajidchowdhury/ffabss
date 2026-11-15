/**
 * Public homepage (§S5) — fully DB-driven. Sections render in the admin-defined
 * order, honoring isEnabled toggles. president_message / gs_message and the
 * three preview sections arrive in Session S6; until then they intentionally
 * render nothing when enabled.
 */
import { getHomepageSections, getHomeStats } from "@/lib/homepage";
import { getSettings } from "@/lib/settings";
import { HeroSection } from "@/components/home/hero-section";
import { OverviewSection } from "@/components/home/overview-section";
import { StatsSection } from "@/components/home/stats-section";
import { ValuesSection } from "@/components/home/values-section";

// Section control must take effect the moment an admin saves.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [sections, stats, settings] = await Promise.all([getHomepageSections(), getHomeStats(), getSettings()]);

  return (
    <>
      {sections.map((section) => {
        switch (section.key) {
          case "hero":
            return <HeroSection key={section.key} config={section.config} />;
          case "overview":
            return (
              <OverviewSection
                key={section.key}
                config={section.config}
                settings={settings}
                memberCount={stats.members}
              />
            );
          case "stats":
            return <StatsSection key={section.key} config={section.config} stats={stats} settings={settings} />;
          case "mission_vision":
            return <ValuesSection key={section.key} config={section.config} />;
          // Session S6: leader messages + committee/members/notices previews.
          default:
            return null;
        }
      })}
    </>
  );
}
