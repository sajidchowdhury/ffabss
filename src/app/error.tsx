"use client";

/**
 * Global error boundary (§S13 task 5) — dignified Bengali message with a
 * retry action. Rendering errors must never leave the user on a white page.
 */

import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center bg-[#FAF7F0] px-4 py-16 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="size-8" aria-hidden />
      </span>

      <h1 className="mt-6 font-heading text-2xl font-bold text-foreground sm:text-3xl">
        কিছু একটা সমস্যা হয়েছে
      </h1>
      <p className="mt-3 max-w-md text-base leading-relaxed text-muted-foreground">
        পৃষ্ঠাটি দেখানোর সময় একটি প্রযুক্তিগত ত্রুটি দেখা দিয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন — সমস্যা থেকে গেলে কিছুক্ষণ পর আবার চেষ্টা করুন।
      </p>

      <button
        type="button"
        onClick={reset}
        className="mt-8 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
      >
        <RotateCcw className="size-4" aria-hidden />
        আবার চেষ্টা করুন
      </button>

      {error.digest ? (
        <p className="mt-4 text-xs text-muted-foreground/70">ত্রুটি কোড: {error.digest}</p>
      ) : null}
    </div>
  );
}
