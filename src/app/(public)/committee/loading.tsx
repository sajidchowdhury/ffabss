/**
 * Route-level loading skeleton for /committee (§S13 task 5).
 */
import { Skeleton } from "@/components/ui/skeleton";

export default function CommitteeLoading() {
  return (
    <div role="status" aria-label="লোড হচ্ছে" className="animate-in">
      <span className="sr-only">লোড হচ্ছে…</span>

      <div className="border-b border-border/60 bg-primary/95 px-4 pb-10 pt-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-4">
          <Skeleton className="h-9 w-72 bg-white/20" />
          <Skeleton className="h-4 w-full max-w-xl bg-white/20" />
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Leadership spotlight */}
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 rounded-2xl border border-border bg-card p-6">
              <Skeleton className="size-16 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-6 w-24 rounded-full" />
              </div>
            </div>
          ))}
        </div>

        {/* Member grid */}
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex flex-col items-center rounded-2xl border border-border bg-card p-4">
              <Skeleton className="size-20 rounded-full" />
              <Skeleton className="mt-3 h-5 w-24" />
              <Skeleton className="mt-2 h-6 w-20 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
