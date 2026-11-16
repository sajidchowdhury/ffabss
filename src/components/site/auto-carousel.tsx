"use client";

/**
 * Auto-playing carousel built on the shared Embla carousel — used by the
 * homepage hero, committee preview, featured members and notices previews.
 * Auto-advances every `delay` ms, pauses while hovered and after manual
 * navigation keeps going, and honours prefers-reduced-motion by staying still.
 * Edge arrows and Bengali-labelled dots give full manual control.
 */
import * as React from "react";
import Autoplay from "embla-carousel-autoplay";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from "@/components/ui/carousel";
import { cn } from "@/lib/utils";
import { toBn } from "@/lib/bangla";

type AutoCarouselProps = {
  /** Slide contents, rendered one per CarouselItem. */
  items: React.ReactNode[];
  ariaLabel: string;
  className?: string;
  /** Tailwind basis classes per slide, e.g. "basis-1/2 md:basis-1/3". */
  itemClassName?: string;
  arrowClassName?: string;
  dotsClassName?: string;
  /** Milliseconds between auto-advances. */
  delay?: number;
  showArrows?: boolean;
  showDots?: boolean;
};

export function AutoCarousel({
  items,
  ariaLabel,
  className,
  itemClassName,
  arrowClassName,
  dotsClassName,
  delay = 4500,
  showArrows = true,
  showDots = true,
}: AutoCarouselProps) {
  const [api, setApi] = React.useState<CarouselApi>();
  const [selected, setSelected] = React.useState(0);
  const count = items.length;

  const plugins = React.useMemo(
    () => [Autoplay({ delay, stopOnInteraction: false, stopOnMouseEnter: true })],
    [delay],
  );

  React.useEffect(() => {
    if (!api) return;
    const onSelect = () => setSelected(api.selectedScrollSnap());
    onSelect();
    api.on("select", onSelect);
    api.on("reInit", onSelect);
    return () => {
      api.off("select", onSelect);
      api.off("reInit", onSelect);
    };
  }, [api]);

  // Respect reduced-motion users — keep the carousel still.
  React.useEffect(() => {
    if (!api) return;
    if (typeof window === "undefined") return;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const autoplay = api.plugins()?.autoplay as { stop?: () => void } | undefined;
    try {
      autoplay?.stop?.();
    } catch {
      // plugin already torn down — nothing to do
    }
  }, [api]);

  if (count === 0) return null;
  const navigable = count > 1;

  return (
    <Carousel
      opts={{ loop: navigable, align: "start" }}
      plugins={plugins}
      setApi={setApi}
      className={className}
      aria-label={ariaLabel}
    >
      <CarouselContent>
        {items.map((item, index) => (
          <CarouselItem key={index} className={itemClassName}>
            {item}
          </CarouselItem>
        ))}
      </CarouselContent>
      {navigable && showArrows && (
        <>
          <CarouselPrevious
            variant="outline"
            className={cn(
              "-left-2.5 size-9 rounded-full border-border/70 bg-white/95 text-foreground shadow-md transition hover:bg-white disabled:opacity-50 md:-left-4 md:size-10",
              arrowClassName,
            )}
          />
          <CarouselNext
            variant="outline"
            className={cn(
              "-right-2.5 size-9 rounded-full border-border/70 bg-white/95 text-foreground shadow-md transition hover:bg-white disabled:opacity-50 md:-right-4 md:size-10",
              arrowClassName,
            )}
          />
        </>
      )}
      {navigable && showDots && (
        <div className={cn("flex items-center justify-center gap-2 pt-4", dotsClassName)}>
          {items.map((_, index) => (
            <button
              key={index}
              type="button"
              aria-label={`স্লাইড ${toBn(index + 1)} দেখান`}
              aria-current={selected === index}
              onClick={() => api?.scrollTo(index)}
              className={cn(
                "h-2 rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                selected === index ? "w-7 bg-gold" : "w-2 bg-gold/35 hover:bg-gold/60",
              )}
            />
          ))}
        </div>
      )}
    </Carousel>
  );
}
