"use client";

import type { ReactNode } from "react";
import { useInView } from "@/hooks/use-in-view";
import { cn } from "@/lib/utils";

type RevealProps = {
  children: ReactNode;
  className?: string;
  /** Transition delay in milliseconds — useful for staggered lists. */
  delay?: number;
  direction?: "up" | "left" | "right" | "zoom";
};

const HIDDEN: Record<NonNullable<RevealProps["direction"]>, string> = {
  up: "translate-y-8",
  left: "-translate-x-8",
  right: "translate-x-8",
  zoom: "scale-95",
};

/**
 * Lightweight scroll-reveal wrapper. Animates once when the element enters
 * the viewport; honors prefers-reduced-motion through global CSS.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  direction = "up",
}: RevealProps) {
  const { ref, inView } = useInView<HTMLDivElement>();

  return (
    <div
      ref={ref}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
      className={cn(
        "transition-all duration-700 ease-out will-change-transform",
        inView
          ? "translate-x-0 translate-y-0 scale-100 opacity-100"
          : cn("opacity-0", HIDDEN[direction]),
        className
      )}
    >
      {children}
    </div>
  );
}
