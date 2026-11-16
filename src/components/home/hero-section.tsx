import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Handshake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/site/reveal";
import { AutoCarousel } from "@/components/site/auto-carousel";
import { DEFAULT_HERO_TAGLINE } from "@/lib/site-defaults";

type Cta = { label?: string; href?: string };
type HeroSlide = { imagePath: string; captionBn: string };

const FALLBACK_IMAGE = "/images/hero-market.jpg";

/**
 * Collect admin-defined hero slides (config.slides) with the default slogan on
 * each; falls back to the legacy single imagePath so existing configs keep
 * rendering. Every slide carries the slogan badge separately.
 */
function resolveSlides(config: Record<string, unknown>): HeroSlide[] {
  const raw = Array.isArray(config.slides) ? (config.slides as Record<string, unknown>[]) : [];
  const slides = raw
    .map((slide) => ({
      imagePath: typeof slide.imagePath === "string" ? slide.imagePath.trim() : "",
      captionBn: typeof slide.captionBn === "string" && slide.captionBn.trim() ? slide.captionBn.trim() : DEFAULT_HERO_TAGLINE,
    }))
    .filter((slide) => slide.imagePath.length > 0);
  if (slides.length === 0) {
    const legacy = typeof config.imagePath === "string" && config.imagePath.trim() ? config.imagePath.trim() : FALLBACK_IMAGE;
    slides.push({ imagePath: legacy, captionBn: DEFAULT_HERO_TAGLINE });
  }
  return slides;
}

/**
 * Homepage hero (§S5) — green gradient band with gold CTA on the left and an
 * auto-sliding image carousel on the right; every slide shows the slogan
 * badge. Copy and CTAs come from the section's admin config with safe
 * fallbacks.
 */
export function HeroSection({ config }: { config: Record<string, unknown> }) {
  const heading = typeof config.heading === "string" && config.heading ? config.heading : "ফল আড়তদার ব্যবসায়ী সমবায় সমিতি";
  const subheading = typeof config.subheading === "string" ? config.subheading : "";

  const primary = (config.primaryCta ?? {}) as Cta;
  const secondary = (config.secondaryCta ?? {}) as Cta;

  const slides = resolveSlides(config);
  const slideNodes = slides.map((slide, index) => (
    <figure
      key={`${slide.imagePath}-${index}`}
      className="relative overflow-hidden rounded-3xl border border-gold/40 shadow-2xl"
    >
      <Image
        src={slide.imagePath}
        alt={`${slide.captionBn} — সমিতির হিরো ছবি`}
        width={1152}
        height={864}
        priority={index === 0}
        sizes="(max-width: 1024px) 100vw, 50vw"
        className="aspect-[4/3] w-full object-cover"
        unoptimized={slide.imagePath.startsWith("/uploads/")}
      />
      <figcaption className="absolute inset-x-3 bottom-3 sm:inset-x-5 sm:bottom-5">
        <div className="flex items-center gap-3 rounded-2xl bg-card/95 p-3.5 shadow-xl ring-1 ring-black/10 backdrop-blur-sm">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold">
            <Handshake className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium leading-snug text-foreground sm:text-[15px]">{slide.captionBn}</p>
        </div>
      </figcaption>
    </figure>
  ));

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
          <AutoCarousel
            items={slideNodes}
            ariaLabel="হিরো ব্যানারের ছবিসমূহ"
            delay={4500}
            itemClassName="basis-full"
            arrowClassName="border-white/40 bg-white/90 text-primary shadow-lg hover:bg-white"
            dotsClassName="pt-5"
          />
        </Reveal>
      </div>
    </section>
  );
}
