import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/site/reveal";
import { AutoCarousel } from "@/components/site/auto-carousel";
import { SectionHeading } from "@/components/site/section-heading";
import { toBn } from "@/lib/bangla";
import type { FeaturedMemberData } from "@/lib/homepage";

const FALLBACK_PHOTO = "/images/placeholder-avatar.png";

/**
 * Featured members row (§S6) — dignified equal-height cards for featured
 * members in an auto-rotating carousel so every face comes around; view-all
 * CTA goes to the member directory.
 */
export function FeaturedMembers({
  config,
  members,
}: {
  config: Record<string, unknown>;
  members: FeaturedMemberData[];
}) {
  const heading = typeof config.heading === "string" && config.heading ? config.heading : "উল্লেখযোগ্য সদস্যবৃন্দ";
  const viewAllHref = typeof config.viewAllHref === "string" && config.viewAllHref ? config.viewAllHref : "/members";
  const viewAllLabel = typeof config.viewAllLabel === "string" && config.viewAllLabel ? config.viewAllLabel : "সব সদস্য দেখুন";

  return (
    <section className="bg-secondary/40 py-14 md:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="সমিতির সদস্য"
          title={heading}
          description="ফল ব্যবসায়ের সঙ্গে যুক্ত আমাদের সম্মানিত সদস্যবৃন্দ।"
        />
        <AutoCarousel
          className="mt-10"
          ariaLabel="উল্লেখযোগ্য সদস্যবৃন্দ"
          delay={5000}
          itemClassName="basis-1/2 md:basis-1/3 lg:basis-1/4"
          items={members.map((member, index) => (
            <Reveal key={member.memberCode} delay={(index % 4) * 90} className="h-full">
              <div className="h-full rounded-2xl border border-border bg-card p-5 text-center shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
                <div className="relative mx-auto size-20 overflow-hidden rounded-full border-2 border-primary/20 bg-muted shadow-sm">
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
                {member.businessName && (
                  <p className="mt-1 truncate text-sm text-muted-foreground">{member.businessName}</p>
                )}
                <p className="mt-2 inline-block rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-primary" dir="ltr">
                  {member.memberCode}
                </p>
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
                  {viewAllLabel} ({toBn(members.length)} জন প্রদর্শিত)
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
