"use client";

/**
 * Leader message section (§S6) — president / general secretary card with a
 * read-more dialog holding the full message. Rendered only when the section
 * is enabled AND an active message exists for that position.
 */
import Image from "next/image";
import { Quote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Reveal } from "@/components/site/reveal";
import { SectionHeading } from "@/components/site/section-heading";
import type { LeaderMessageData } from "@/lib/homepage";

const FALLBACK_PHOTO = "/images/placeholder-avatar.png";

export function LeaderMessageSection({
  heading,
  message,
  positionLabel,
  tinted,
}: {
  heading: string;
  message: LeaderMessageData;
  positionLabel: string;
  /** Alternating band background for consecutive message sections. */
  tinted: boolean;
}) {
  const shortText = message.shortMessage.trim() || `${message.fullMessage.trim().slice(0, 180)}…`;

  return (
    <section className={tinted ? "bg-secondary/40 py-14 md:py-20" : "bg-background py-14 md:py-20"}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading eyebrow="মুখপাত্র" title={heading} description={`${positionLabel}ের পক্ষ থেকে সমিতি ও সদস্যদের উদ্দেশ্যে বক্তব্য।`} />

        <Reveal delay={120}>
          <div className="mx-auto mt-10 max-w-3xl rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
            <div className="flex flex-col gap-6 sm:flex-row">
              <div className="relative size-24 shrink-0 overflow-hidden rounded-2xl border border-gold/40 shadow-sm">
                <Image
                  src={message.photoPath?.trim() || FALLBACK_PHOTO}
                  alt={`${positionLabel} ${message.name}`}
                  fill
                  sizes="96px"
                  className="object-cover"
                  unoptimized={(message.photoPath ?? "").startsWith("/uploads/")}
                />
              </div>
              <div className="min-w-0 flex-1">
                <Quote className="size-6 text-gold" aria-hidden="true" />
                <p className="mt-3 leading-relaxed text-foreground/90">{shortText}</p>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-heading font-bold text-foreground">{message.name}</p>
                    <p className="text-sm text-gold">{positionLabel}</p>
                  </div>
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="outline" className="min-h-11 border-gold/50 text-primary hover:bg-gold/10 hover:text-primary">
                        পুরো বাণী পড়ুন
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl">
                      <DialogHeader>
                        <div className="flex items-center gap-4">
                          <span className="relative size-14 shrink-0 overflow-hidden rounded-xl border border-gold/40">
                            <Image
                              src={message.photoPath?.trim() || FALLBACK_PHOTO}
                              alt={`${positionLabel} ${message.name}`}
                              fill
                              sizes="56px"
                              className="object-cover"
                              unoptimized={(message.photoPath ?? "").startsWith("/uploads/")}
                            />
                          </span>
                          <div>
                            <DialogTitle className="font-heading">{message.name}</DialogTitle>
                            <DialogDescription className="text-gold">{positionLabel}</DialogDescription>
                          </div>
                        </div>
                      </DialogHeader>
                      <div
                        className="max-h-[60vh] overflow-y-auto whitespace-pre-wrap pr-2 leading-relaxed text-foreground/90 [scrollbar-width:thin]"
                        tabIndex={0}
                      >
                        {message.fullMessage}
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
