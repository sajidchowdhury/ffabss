import { Landmark, MapPin, Users } from "lucide-react";
import { Reveal } from "@/components/site/reveal";
import { toBn } from "@/lib/bangla";
import type { SettingsMap } from "@/lib/settings";

/**
 * Association overview strip (§S5) — heading and intro text from the section
 * config, with quick facts (established year, registered members, address)
 * resolved from site settings and live member counts.
 */
export function OverviewSection({
  config,
  settings,
  memberCount,
}: {
  config: Record<string, unknown>;
  settings: SettingsMap;
  memberCount: number;
}) {
  const heading = typeof config.heading === "string" && config.heading ? config.heading : "";
  const text = typeof config.text === "string" ? config.text : "";

  const establishedYear = (settings.established_year ?? "").trim();
  const address = (settings.address_bn ?? "").trim();

  const facts: { icon: typeof Landmark; label: string; value: string }[] = [];
  if (establishedYear) {
    facts.push({ icon: Landmark, label: "প্রতিষ্ঠাকাল", value: `${toBn(establishedYear)} সাল` });
  }
  facts.push({ icon: Users, label: "নিবন্ধিত সদস্য", value: `${toBn(memberCount)} জন` });
  if (address) {
    facts.push({ icon: MapPin, label: "ঠিকানা", value: address });
  }

  return (
    <section className="border-b border-border bg-secondary/40 py-12 md:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal className="mx-auto max-w-3xl text-center">
          {heading && <h2 className="font-heading text-2xl font-bold text-foreground md:text-3xl">{heading}</h2>}
          {text && <p className="mt-4 leading-relaxed text-muted-foreground md:text-lg">{text}</p>}
        </Reveal>

        {facts.length > 0 && (
          <Reveal delay={120}>
            <dl className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {facts.map((fact) => (
                <div
                  key={fact.label}
                  className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-sm"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <fact.icon className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-xs text-muted-foreground">{fact.label}</dt>
                    <dd className="truncate font-medium text-foreground">{fact.value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </Reveal>
        )}
      </div>
    </section>
  );
}
