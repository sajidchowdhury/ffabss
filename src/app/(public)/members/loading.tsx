/**
 * Route-level loading skeleton for /members (§S13 task 5) — mirrors the
 * page hero + search form + card grid shape so navigation feels instant.
 */
import { Skeleton } from "@/components/ui/skeleton";

export default function MembersLoading() {
  return (
    <div role="status" aria-label="লোড হচ্ছে" className="animate-in">
      <span className="sr-only">লোড হচ্ছে…</span>

      {/* Page hero band */}
      <div className="border-b border-border/60 bg-primary/95 px-4 pb-10 pt-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-4">
          <Skeleton className="h-9 w-64 bg-white/20" />
          <Skeleton className="h-4 w-full max-w-xl bg-white/20" />
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Search + filter row */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Skeleton className="h-12 flex-1 rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl sm:w-44" />
        </div>

        {/* Category chips */}
        <div className="mt-5 flex flex-wrap gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-28 rounded-full" />
          ))}
        </div>

        {/* Card grid */}
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-2xl border border-border bg-card p-5">
              <div className="flex flex-col items-center">
                <Skeleton className="size-24 rounded-full" />
                <Skeleton className="mt-4 h-5 w-32" />
                <Skeleton className="mt-2 h-4 w-40" />
                <Skeleton className="mt-3 h-6 w-24 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
