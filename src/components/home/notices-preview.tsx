import Link from "next/link";
import { ArrowRight, CalendarDays, Pin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/site/reveal";
import { AutoCarousel } from "@/components/site/auto-carousel";
import { SectionHeading } from "@/components/site/section-heading";
import { formatBnDate } from "@/lib/bangla";
import type { NoticePreviewData } from "@/lib/homepage";

/**
 * Latest notices preview (§S6) — most recent published notices in an
 * auto-rotating carousel with Bengali dates, pinned-first; cards link to the
 * notice detail page (/notices/[slug]).
 */
export function NoticesPreview({
  config,
  notices,
}: {
  config: Record<string, unknown>;
  notices: NoticePreviewData[];
}) {
  const heading = typeof config.heading === "string" && config.heading ? config.heading : "সাম্প্রতিক নোটিশ";
  const viewAllHref = typeof config.viewAllHref === "string" && config.viewAllHref ? config.viewAllHref : "/notices";
  const viewAllLabel = typeof config.viewAllLabel === "string" && config.viewAllLabel ? config.viewAllLabel : "সব নোটিশ দেখুন";

  return (
    <section className="bg-background py-14 md:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="বিজ্ঞপ্তি"
          title={heading}
          description="সমিতির সর্বশেষ ঘোষণা ও নির্দেশনাবলি।"
        />
        <AutoCarousel
          className="mt-10"
          ariaLabel="সাম্প্রতিক নোটিশসমূহ"
          delay={5500}
          itemClassName="basis-full md:basis-1/2 lg:basis-1/3"
          items={notices.map((notice, index) => (
            <Reveal key={notice.slug} delay={(index % 3) * 100} className="h-full">
              <Link
                href={`/notices/${notice.slug}`}
                className="group flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-gold/50 hover:shadow-lg"
              >
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <CalendarDays className="size-3.5 text-gold" aria-hidden="true" />
                  <span>{notice.date ? formatBnDate(notice.date) : ""}</span>
                  {notice.isPinned && (
                    <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 font-semibold text-gold">
                      <Pin className="size-3" aria-hidden="true" /> পিন করা
                    </span>
                  )}
                </div>
                <h3 className="mt-3 font-heading text-[17px] font-bold leading-snug text-foreground transition-colors group-hover:text-primary">
                  {notice.titleBn}
                </h3>
                {notice.excerpt && (
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{notice.excerpt}</p>
                )}
                <span className="mt-auto pt-4 text-sm font-semibold text-primary">
                  বিস্তারিত পড়ুন <span aria-hidden="true">→</span>
                </span>
              </Link>
            </Reveal>
          ))}
        />

        {viewAllHref && viewAllLabel && (
          <Reveal delay={200}>
            <div className="mt-10 text-center">
              <Button
                asChild
                size="lg"
                variant="outline"
                className="min-h-12 border-primary/40 px-6 text-[16px] font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
              >
                <Link href={viewAllHref}>
                  {viewAllLabel}
                  <ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </Reveal>
        )}
      </div>
    </section>
  );
}
