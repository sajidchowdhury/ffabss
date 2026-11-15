/**
 * URL-param pagination for public listings (§S10 members, reused by notices).
 * Windowed page numbers with prev/next; fully server-rendered links so
 * navigation works without client JS.
 */
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toBn } from "@/lib/bangla";
import { cn } from "@/lib/utils";

type ListPaginationProps = {
  page: number;
  totalPages: number;
  /** Returns the href for a given page number (preserving other params). */
  hrefFor: (page: number) => string;
  className?: string;
};

/** Compact windowed page list, e.g. 1 … 3 [4] 5 … 9. */
function pageWindow(page: number, totalPages: number): (number | "…")[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const pages = new Set<number>([1, totalPages, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  let prev = 0;
  for (const p of sorted) {
    if (prev && p - prev > 1) out.push("…");
    out.push(p);
    prev = p;
  }
  return out;
}

const linkBase =
  "inline-flex h-11 min-w-11 items-center justify-center rounded-lg border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2";

export function ListPagination({ page, totalPages, hrefFor, className }: ListPaginationProps) {
  if (totalPages <= 1) return null;
  const window = pageWindow(page, totalPages);

  return (
    <nav
      className={cn("flex flex-wrap items-center justify-center gap-2", className)}
      aria-label="পৃষ্ঠা পরিবর্তন"
    >
      {page > 1 ? (
        <Link
          href={hrefFor(page - 1)}
          className={cn(linkBase, "border-border bg-card text-foreground hover:bg-secondary")}
          aria-label="পূর্ববর্তী পৃষ্ঠা"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">পূর্ববর্তী</span>
        </Link>
      ) : (
        <span
          className={cn(linkBase, "border-border/60 bg-card/50 text-muted-foreground opacity-60")}
          aria-disabled="true"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">পূর্ববর্তী</span>
        </span>
      )}

      {window.map((p, index) =>
        p === "…" ? (
          <span key={`gap-${index}`} className="px-1 text-sm text-muted-foreground" aria-hidden="true">
            …
          </span>
        ) : p === page ? (
          <span
            key={p}
            aria-current="page"
            className={cn(linkBase, "border-primary bg-primary text-primary-foreground")}
          >
            {toBn(p)}
          </span>
        ) : (
          <Link
            key={p}
            href={hrefFor(p)}
            className={cn(linkBase, "border-border bg-card text-foreground hover:bg-secondary")}
          >
            {toBn(p)}
          </Link>
        )
      )}

      {page < totalPages ? (
        <Link
          href={hrefFor(page + 1)}
          className={cn(linkBase, "border-border bg-card text-foreground hover:bg-secondary")}
          aria-label="পরবর্তী পৃষ্ঠা"
        >
          <span className="hidden sm:inline">পরবর্তী</span>
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      ) : (
        <span
          className={cn(linkBase, "border-border/60 bg-card/50 text-muted-foreground opacity-60")}
          aria-disabled="true"
        >
          <span className="hidden sm:inline">পরবর্তী</span>
          <ChevronRight className="size-4" aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}
