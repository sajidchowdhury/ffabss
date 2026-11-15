"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useInView } from "@/hooks/use-in-view";
import { toBn } from "@/lib/bangla";
import { cn } from "@/lib/utils";

type StatCounterProps = {
  value: number;
  label: string;
  /** Pre-sized icon element rendered inside the gold badge, e.g. <Users className="h-6 w-6" /> */
  icon?: ReactNode;
  /** Animation duration in ms (ignored when reduced motion is preferred). */
  duration?: number;
  className?: string;
};

/**
 * Animated statistic that counts from 0 to `value` (rendered in Bengali
 * digits) when scrolled into view. Falls back to the final value instantly
 * for users who prefer reduced motion.
 */
export function StatCounter({
  value,
  label,
  icon,
  duration = 1400,
  className,
}: StatCounterProps) {
  const { ref, inView } = useInView<HTMLDivElement>();
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let frame = 0;
    let start: number | null = null;

    const step = (time: number) => {
      if (start === null) start = time;

      if (reduceMotion) {
        setDisplay(value);
        return;
      }

      const progress = Math.min((time - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(eased * value));
      if (progress < 1) frame = requestAnimationFrame(step);
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [inView, value, duration]);

  return (
    <div
      ref={ref}
      className={cn(
        "h-full rounded-2xl border border-border bg-card p-6 text-center shadow-sm",
        className
      )}
    >
      {icon && (
        <span
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gold/10 text-gold"
          aria-hidden="true"
        >
          {icon}
        </span>
      )}
      <p className="mt-3 font-heading text-3xl font-bold text-primary md:text-4xl">
        {toBn(display)}
      </p>
      <p className="mt-1.5 text-[15px] text-muted-foreground">{label}</p>
    </div>
  );
}
