import {
  Award,
  Eye,
  HeartHandshake,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Reveal } from "@/components/site/reveal";
import { SectionHeading } from "@/components/site/section-heading";

const VALUE_ICONS: Record<string, LucideIcon> = {
  "ঐক্য": Users,
  "সহযোগিতা": HeartHandshake,
  "অধিকার": ShieldCheck,
  "সম্মান": Award,
  "স্বচ্ছতা": Eye,
  "উন্নয়ন": TrendingUp,
};

/**
 * Mission & values grid (§S5) — items fully admin-managed through the
 * section config; icons matched by value title with a tasteful fallback.
 */
export function ValuesSection({ config }: { config: Record<string, unknown> }) {
  const rawItems = Array.isArray(config.items) ? (config.items as Record<string, unknown>[]) : [];
  const items = rawItems
    .map((item) => ({
      title: typeof item.title === "string" ? item.title : "",
      description: typeof item.description === "string" ? item.description : "",
    }))
    .filter((item) => item.title);

  if (items.length === 0) return null;

  return (
    <section className="bg-secondary/40 py-14 md:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="আমাদের মূলনীতি"
          title="যে স্বপ্নে আমরা এক হয়েছি"
          description="সমিতির প্রতিটি কার্যক্রমের পেছনে রয়েছে এই মূলনীতিগুলো — এগুলোই আমাদের পথ দেখায়।"
        />
        <div className="mt-10 grid gap-6 sm:grid-cols-2 md:grid-cols-3">
          {items.map((item, index) => {
            const Icon = VALUE_ICONS[item.title] ?? Sparkles;
            return (
              <Reveal key={item.title} delay={(index % 3) * 120} className="h-full">
                <div className="h-full rounded-2xl border border-border bg-card p-7 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                    <Icon className="h-7 w-7" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 font-heading text-xl font-bold">{item.title}</h3>
                  {item.description && (
                    <p className="mt-2.5 leading-relaxed text-muted-foreground">{item.description}</p>
                  )}
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
