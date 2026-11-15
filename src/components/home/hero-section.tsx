import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Handshake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/site/reveal";

type Cta = { label?: string; href?: string };

const FALLBACK_IMAGE = "/images/hero-market.jpg";

/**
 * Homepage hero (§S5) — green gradient band with gold CTA, market imagery and
 * reveal animation. All copy, image and CTAs come from the section's admin
 * config with safe fallbacks.
 */
export function HeroSection({ config }: { config: Record<string, unknown> }) {
  const heading = typeof config.heading === "string" && config.heading ? config.heading : "ফল আড়তদার ব্যবসায়ী সমবায় সমিতি";
  const subheading = typeof config.subheading === "string" ? config.subheading : "";
  const imagePath = typeof config.imagePath === "string" && config.imagePath ? config.imagePath : FALLBACK_IMAGE;

  const primary = (config.primaryCta ?? {}) as Cta;
  const secondary = (config.secondaryCta ?? {}) as Cta;

  return (
    <section className="relative overflow-hidden bg-primary text-primary-foreground">
      <div
        className="absolute inset-0 bg-gradient-to-br from-[#1B4332] via-primary to-[#0E2A1D]"
        aria-hidden="true"
      />
      <div className="absolute -left-32 top-10 h-80 w-80 rounded-full bg-gold/10 blur-3xl" aria-hidden="true" />
      <div className="absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-white/5 blur-3xl" aria-hidden="true" />

      <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-24 lg:grid lg:grid-cols-2 lg:items-center lg:gap-12 lg:px-8">
        <Reveal>
          <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/15 px-4 py-1.5 text-sm font-medium text-gold">
            <Handshake className="h-4 w-4" aria-hidden="true" />
            ঐক্যবদ্ধ ফল আড়তদার ব্যবসায়ীদের প্রতিনিধিত্বকারী সমিতি
          </span>
          <h1 className="mt-6 font-heading text-4xl font-bold leading-[1.3] md:text-5xl md:leading-[1.3]">
            {heading}
          </h1>
          {subheading && (
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-primary-foreground/85">{subheading}</p>
          )}
          <div className="mt-8 flex flex-wrap gap-4">
            {primary.label && primary.href && (
              <Button
                asChild
                size="lg"
                className="min-h-12 bg-gold px-6 text-[17px] font-semibold text-[#241B02] shadow-lg shadow-gold/20 hover:bg-gold/90"
              >
                <Link href={primary.href}>
                  {primary.label}
                  <ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" />
                </Link>
              </Button>
            )}
            {secondary.label && secondary.href && (
              <Button
                asChild
                size="lg"
                variant="outline"
                className="min-h-12 border-white/40 bg-white/5 px-6 text-[17px] font-medium text-primary-foreground hover:bg-white/15 hover:text-primary-foreground"
              >
                <Link href={secondary.href}>{secondary.label}</Link>
              </Button>
            )}
          </div>
        </Reveal>

        <Reveal delay={150} className="mt-12 lg:mt-0">
          <div className="relative">
            <div className="overflow-hidden rounded-3xl border border-gold/40 shadow-2xl">
              <Image
                src={imagePath}
                alt="ফলের পাইকারি বাজার — ঝুড়িঝুড়ি তাজা ফল"
                width={1152}
                height={864}
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="h-auto w-full object-cover"
              />
            </div>
            <div className="absolute -bottom-6 left-4 right-4 rounded-2xl bg-card p-4 shadow-xl ring-1 ring-black/5 sm:left-8 sm:right-auto sm:max-w-xs">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold">
                  <Handshake className="h-6 w-6" aria-hidden="true" />
                </span>
                <p className="text-sm font-medium leading-snug text-foreground">
                  একতাই আমাদের শক্তি, সম্মানই আমাদের প্রতিশ্রুতি
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
