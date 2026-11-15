import { Handshake, Landmark, ScrollText, Users, type LucideIcon } from "lucide-react";
import { Reveal } from "@/components/site/reveal";
import { SectionHeading } from "@/components/site/section-heading";
import { StatCounter } from "@/components/site/stat-counter";
import { resolveStatValue, type HomeStats } from "@/lib/homepage";
import type { SettingsMap } from "@/lib/settings";

const STAT_ICONS: Record<string, LucideIcon> = {
  members: Users,
  committee: Handshake,
  founded: Landmark,
  notices: ScrollText,
};

/**
 * Stats band (§S5) — animated counters with live values resolved from the
 * database and site settings (Bengali digits via StatCounter). Items without
 * a resolvable value (e.g. empty established year) are skipped.
 */
export function StatsSection({
  config,
  stats,
  settings,
}: {
  config: Record<string, unknown>;
  stats: HomeStats;
  settings: SettingsMap;
}) {
  const rawItems = Array.isArray(config.items) ? (config.items as Record<string, unknown>[]) : [];

  const items = rawItems
    .map((item) => ({
      key: typeof item.key === "string" ? item.key : "",
      labelBn: typeof item.labelBn === "string" ? item.labelBn : "",
      source: typeof item.source === "string" ? item.source : "",
      value: resolveStatValue(typeof item.source === "string" ? item.source : "", stats, settings),
    }))
    .filter((item) => item.labelBn && item.value !== null);

  if (items.length === 0) return null;

  return (
    <section className="bg-background py-14 md:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="এক নজরে"
          title="আমাদের সমিতি"
          description="সমিতির বর্তমান চিত্র — সদস্য, কমিটি ও কার্যক্রম একসাথে।"
        />
        <div className="mt-10 grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
          {items.map((item, index) => {
            const Icon = STAT_ICONS[item.key] ?? Handshake;
            return (
              <Reveal key={item.key || item.labelBn} delay={index * 100}>
                <StatCounter
                  value={item.value as number}
                  label={item.labelBn}
                  icon={<Icon className="h-6 w-6" />}
                  className="h-full"
                />
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
