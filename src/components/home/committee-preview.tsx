import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/site/reveal";
import { AutoCarousel } from "@/components/site/auto-carousel";
import { SectionHeading } from "@/components/site/section-heading";
import type { CommitteePreviewData } from "@/lib/homepage";

const FALLBACK_PHOTO = "/images/placeholder-avatar.png";

/**
 * Committee preview (§S6) — top positions of the current committee in an
 * auto-rotating carousel of elegant cards with gold designation badges; each
 * member's face comes around in turn. View-all CTA goes to /committee.
 */
export function CommitteePreview({
  config,
  data,
}: {
  config: Record<string, unknown>;
  data: CommitteePreviewData;
}) {
  const heading = typeof config.heading === "string" && config.heading ? config.heading : "কার্যনির্বাহী কমিটি";
  const viewAllHref = typeof config.viewAllHref === "string" && config.viewAllHref ? config.viewAllHref : "/committee";
  const viewAllLabel = typeof config.viewAllLabel === "string" && config.viewAllLabel ? config.viewAllLabel : "সকল সদস্য দেখুন";

  return (
    <section className="bg-background py-14 md:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="নেতৃত্ব"
          title={heading}
          description={data.committeeName}
        />
        <AutoCarousel
          className="mt-10"
          ariaLabel="কার্যনির্বাহী কমিটির সদস্যবৃন্দ"
          delay={5000}
          itemClassName="basis-1/2 md:basis-1/3 lg:basis-1/4"
          items={data.members.map((member, index) => (
            <Reveal key={member.id} delay={(index % 4) * 90} className="h-full">
              <div className="h-full rounded-2xl border border-border bg-card p-5 text-center shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
                <div className="relative mx-auto size-20 overflow-hidden rounded-full border-2 border-gold/40 bg-muted shadow-sm">
                  <Image
                    src={member.photoPath?.trim() || FALLBACK_PHOTO}
                    alt={member.name}
                    fill
                    sizes="80px"
                    className="object-cover"
                    unoptimized={(member.photoPath ?? "").startsWith("/uploads/")}
                  />
                </div>
                <h3 className="mt-4 truncate font-heading text-base font-bold text-foreground">{member.name}</h3>
                <p className="mt-1.5 inline-block rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold text-gold">
                  {member.positionBn}
                </p>
                {member.businessName && (
                  <p className="mt-2 truncate text-sm text-muted-foreground">{member.businessName}</p>
                )}
              </div>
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
