/**
 * Public notice card (§S11-b board) — dignified uniform card with Bengali
 * date, category, pinned/important badges and excerpt. Links to the notice
 * detail page. Server component.
 */
import Link from "next/link";
import { CalendarDays, Paperclip, Pin, Star } from "lucide-react";
import { formatBnDate } from "@/lib/bangla";
import type { PublicNoticeListItem } from "@/lib/notices-public";

export function NoticeCard({ notice }: { notice: PublicNoticeListItem }) {
  return (
    <Link
      href={`/notices/${encodeURIComponent(notice.slug)}`}
      className="group flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-gold/50 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
      aria-label={notice.titleBn}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="size-3.5 text-gold" aria-hidden="true" />
          {formatBnDate(notice.date)}
        </span>
        <span className="rounded-full bg-secondary px-2.5 py-0.5 font-semibold text-secondary-foreground">
          {notice.categoryNameBn}
        </span>
        {notice.isPinned && (
          <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 font-semibold text-gold">
            <Pin className="size-3" aria-hidden="true" /> পিন করা
          </span>
        )}
      </div>

      <h3 className="mt-3 font-heading text-[17px] font-bold leading-snug text-foreground transition-colors group-hover:text-primary">
        {notice.titleBn}
        {notice.isImportant && (
          <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 align-middle text-[11px] font-semibold text-destructive">
            <Star className="size-3" aria-hidden="true" /> গুরুত্বপূর্ণ
          </span>
        )}
      </h3>

      {notice.excerpt && (
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{notice.excerpt}</p>
      )}

      <span className="mt-auto pt-3 text-sm font-semibold text-primary transition-colors group-hover:text-gold">
        বিস্তারিত পড়ুন →
      </span>
    </Link>
  );
}

/** Attachment count chip for list contexts (optional display). */
export function NoticeAttachmentChip({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
      <Paperclip className="size-3" aria-hidden="true" /> {count}
    </span>
  );
}
