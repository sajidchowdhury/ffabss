import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/site/reveal";

type Cta = { label?: string; href?: string };

/**
 * Final CTA band (§S6) — green rounded band with gold CTA, fully
 * config-driven from the `cta` homepage section.
 */
export function CtaSection({ config }: { config: Record<string, unknown> }) {
  const heading = typeof config.heading === "string" ? config.heading : "";
  const text = typeof config.text === "string" ? config.text : "";
  const primary = (config.primaryCta ?? {}) as Cta;
  const secondary = (config.secondaryCta ?? {}) as Cta;

  if (!heading && !primary.label) return null;

  return (
    <section className="bg-background px-4 pb-16 pt-14 sm:px-6 md:pb-20 lg:px-8">
      <Reveal>
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl bg-primary px-6 py-14 text-center text-primary-foreground md:py-16">
          <div className="absolute -left-20 -top-20 h-64 w-64 rounded-full bg-gold/15 blur-3xl" aria-hidden="true" />
          <div className="absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-white/5 blur-3xl" aria-hidden="true" />
          <div className="relative">
            {heading && <h2 className="font-heading text-2xl font-bold md:text-3xl">{heading}</h2>}
            {text && <p className="mx-auto mt-3 max-w-xl text-primary-foreground/80">{text}</p>}
            <div className="mt-8 flex flex-wrap justify-center gap-4">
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
          </div>
        </div>
      </Reveal>
    </section>
  );
}
