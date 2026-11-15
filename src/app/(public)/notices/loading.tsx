/**
 * Route-level loading skeleton for /notices (§S13 task 5).
 */
import { Skeleton } from "@/components/ui/skeleton";

export default function NoticesLoading() {
  return (
    <div role="status" aria-label="লোড হচ্ছে" className="animate-in">
      <span className="sr-only">লোড হচ্ছে…</span>

      <div className="border-b border-border/60 bg-primary/95 px-4 pb-10 pt-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-4">
          <Skeleton className="h-9 w-56 bg-white/20" />
          <Skeleton className="h-4 w-full max-w-xl bg-white/20" />
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Skeleton className="h-12 flex-1 rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl sm:w-48" />
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-28 rounded-full" />
          ))}
        </div>

        {/* Notice list rows */}
        <div className="mt-8 space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-2xl border border-border bg-card p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <Skeleton className="h-6 w-20 rounded-full" />
                <Skeleton className="h-4 w-28" />
              </div>
              <Skeleton className="mt-3 h-6 w-3/4" />
              <Skeleton className="mt-3 h-4 w-full" />
              <Skeleton className="mt-2 h-4 w-2/3" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
