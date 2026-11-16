"use client";

/**
 * NoticesView — §S11-a notice board table.
 * Filters: search (title/excerpt/content), category, status.
 * Row actions: edit (full form), pin toggle, important toggle, publish /
 * archive / back-to-draft quick transitions, view on site. Notices are never
 * hard-deleted — archive is the terminal record-keeping state (§S11).
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { NOTICE_STATUS_LABELS_BN, NOTICE_STATUSES, type NoticeStatus } from "@/lib/validation";
import { formatBnDateTime, toBn } from "@/lib/bangla";
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  Megaphone,
  Paperclip,
  Pencil,
  Pin,
  Search,
  SendToBack,
  Star,
} from "lucide-react";

export type AdminNotice = {
  id: number;
  titleBn: string;
  slug: string;
  categoryId: number;
  categoryNameBn: string;
  excerpt: string | null;
  status: NoticeStatus;
  isPinned: boolean;
  isImportant: boolean;
  publishAt: string | null;
  views: number;
  attachmentCount: number;
  createdAt: string;
  updatedAt: string;
};

export type AdminNoticeCategory = { id: number; nameBn: string; sortOrder: number; noticeCount: number };

const STATUS_STYLES: Record<NoticeStatus, string> = {
  DRAFT: "bg-muted text-muted-foreground border-border",
  PUBLISHED: "bg-primary/10 text-primary border-primary/30",
  ARCHIVED: "bg-secondary text-secondary-foreground border-border",
};

/** Next workflow step offered per status (quick action). */
const NEXT_STEP: Record<NoticeStatus, { to: NoticeStatus; label: string; icon: typeof SendToBack } | null> = {
  DRAFT: { to: "PUBLISHED", label: "প্রকাশ করুন", icon: SendToBack },
  PUBLISHED: { to: "ARCHIVED", label: "আর্কাইভ করুন", icon: Archive },
  ARCHIVED: { to: "DRAFT", label: "খসড়ায় ফেরত", icon: Pencil },
};

export function NoticesView() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const queryKey = useMemo(
    () => ["admin-notices", { search, categoryId, status, page }],
    [search, categoryId, status, page],
  );

  const { data, isLoading, isError } = useQuery<{ notices: AdminNotice[]; total: number; page: number; totalPages: number }>({
    queryKey,
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set("page", String(page));
      if (search) params.set("q", search);
      if (categoryId !== "all") params.set("categoryId", categoryId);
      if (status !== "all") params.set("status", status);
      const res = await fetch(`/api/admin/notices?${params.toString()}`);
      if (!res.ok) throw new Error("নোটিশের তালিকা আনা যায়নি");
      return (await res.json()) as { notices: AdminNotice[]; total: number; page: number; totalPages: number };
    },
  });

  const { data: categoriesData } = useQuery<{ categories: AdminNoticeCategory[] }>({
    queryKey: ["admin-notice-categories"],
    queryFn: async () => {
      const res = await fetch("/api/admin/notice-categories");
      if (!res.ok) throw new Error("ক্যাটাগরি আনা যায়নি");
      return (await res.json()) as { categories: AdminNoticeCategory[] };
    },
  });
  const categories = categoriesData?.categories ?? [];

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-notices"] });
    queryClient.invalidateQueries({ queryKey: ["admin-notice-categories"] });
  };

  const quickMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: Record<string, unknown> }) => {
      const res = await fetch(`/api/admin/notices/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "পরিবর্তন করা যায়নি।");
    },
    onSuccess: () => invalidate(),
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const notices = data?.notices ?? [];
  const totalPages = data?.totalPages ?? 1;
  const busy = quickMutation.isPending;

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden /> নোটিশের তালিকা লোড হচ্ছে…
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>নোটিশের তালিকা আনা যায়নি — পৃষ্ঠাটি রিফ্রেশ করে আবার চেষ্টা করুন।</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">সকল নোটিশ</h1>
        <p className="text-sm text-muted-foreground">
          সমিতির বিজ্ঞপ্তি এখানে ব্যবস্থাপনা করুন — খসড়া → প্রকাশিত → সংরক্ষিত ধারায় নোটিশ চলে; নির্দিষ্ট সময়ে স্বয়ংক্রিয় প্রকাশের জন্য প্রকাশের তারিখ দিন।
        </p>
      </header>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="শিরোনাম বা বিষয়বস্তু দিয়ে খুঁজুন…"
            className="bg-white pl-9"
            aria-label="নোটিশ খুঁজুন"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:w-auto">
          <Select
            value={categoryId}
            onValueChange={(v) => {
              setCategoryId(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-full bg-white sm:w-40" aria-label="ক্যাটাগরি ফিল্টার">
              <SelectValue placeholder="ক্যাটাগরি" />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="all">সব ক্যাটাগরি</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat.id} value={String(cat.id)}>
                  {cat.nameBn}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-full bg-white sm:w-40" aria-label="অবস্থা ফিল্টার">
              <SelectValue placeholder="অবস্থা" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">সব অবস্থা</SelectItem>
              {NOTICE_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {NOTICE_STATUS_LABELS_BN[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          asChild
          className="bg-primary text-primary-foreground hover:bg-primary/90"
        >
          <Link href="/admin/notices/new">
            <Megaphone className="size-4" aria-hidden /> নতুন নোটিশ
          </Link>
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        মোট <strong className="font-bold text-foreground">{toBn(data.total)}</strong>টি নোটিশ পাওয়া গেছে
      </p>

      {notices.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          কোনো নোটিশ পাওয়া যায়নি। ফিল্টার বদলে দেখুন অথবা নতুন নোটিশ তৈরি করুন।
        </div>
      ) : (
        <ul className="space-y-3">
          {notices.map((notice) => {
            const next = NEXT_STEP[notice.status];
            return (
              <li
                key={notice.id}
                className="rounded-xl border border-border bg-card p-4 shadow-sm transition-colors hover:border-gold/40"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
                  {/* Title + meta */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                          STATUS_STYLES[notice.status],
                        )}
                      >
                        {NOTICE_STATUS_LABELS_BN[notice.status]}
                      </span>
                      {notice.isPinned && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 text-[11px] font-semibold text-gold">
                          <Pin className="size-3" aria-hidden /> পিন করা
                        </span>
                      )}
                      {notice.isImportant && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-semibold text-destructive">
                          <Star className="size-3" aria-hidden /> গুরুত্বপূর্ণ
                        </span>
                      )}
                      {notice.attachmentCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                          <Paperclip className="size-3" aria-hidden /> {notice.attachmentCount}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-2 font-heading text-[17px] font-bold leading-snug text-foreground">
                      {notice.titleBn}
                    </h2>
                    {notice.excerpt && (
                      <p className="mt-1 line-clamp-1 text-sm text-muted-foreground">{notice.excerpt}</p>
                    )}
                    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground/80">{notice.categoryNameBn}</span>
                      <span>
                        {notice.status === "PUBLISHED"
                          ? `প্রকাশ: ${notice.publishAt ? formatBnDateTime(notice.publishAt) : "—"}`
                          : notice.status === "DRAFT"
                            ? "প্রকাশ হয়নি"
                            : `আর্কাইভ · প্রকাশ: ${notice.publishAt ? formatBnDateTime(notice.publishAt) : "—"}`}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Eye className="size-3" aria-hidden /> {notice.views} বার পঠিত
                      </span>
                      <span dir="ltr" className="opacity-70">
                        /notices/{notice.slug}
                      </span>
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 lg:justify-end">
                    {notice.status === "PUBLISHED" && (
                      <Button asChild variant="ghost" size="sm" className="text-primary hover:bg-secondary">
                        <a href={`/notices/${notice.slug}`} target="_blank" rel="noopener noreferrer">
                          সাইটে দেখুন
                        </a>
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant={notice.isPinned ? "default" : "outline"}
                      size="sm"
                      disabled={busy}
                      className={notice.isPinned ? "bg-gold text-[#241B02] hover:bg-gold/85" : ""}
                      onClick={() => quickMutation.mutate({ id: notice.id, payload: { isPinned: !notice.isPinned } })}
                      aria-label={notice.isPinned ? "পিন সরান" : "পিন করুন"}
                    >
                      <Pin className="size-3.5" aria-hidden /> {notice.isPinned ? "পিন আছে" : "পিন"}
                    </Button>
                    <Button
                      type="button"
                      variant={notice.isImportant ? "default" : "outline"}
                      size="sm"
                      disabled={busy}
                      className={notice.isImportant ? "bg-destructive text-destructive-foreground hover:bg-destructive/85" : ""}
                      onClick={() => quickMutation.mutate({ id: notice.id, payload: { isImportant: !notice.isImportant } })}
                      aria-label={notice.isImportant ? "গুরুত্বপূর্ণ ব্যাজ সরান" : "গুরুত্বপূর্ণ করুন"}
                    >
                      <Star className="size-3.5" aria-hidden /> {notice.isImportant ? "গুরুত্বপূর্ণ" : "গুরুত্ব"}
                    </Button>
                    {next && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => quickMutation.mutate({ id: notice.id, payload: { status: next.to } })}
                      >
                        <next.icon className="size-3.5" aria-hidden /> {next.label}
                      </Button>
                    )}
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/admin/notices/${notice.id}/edit`}>
                        <Pencil className="size-3.5" aria-hidden /> সম্পাদনা
                      </Link>
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <nav className="flex items-center justify-center gap-2 pt-2" aria-label="পৃষ্ঠা পরিবর্তন">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            aria-label="পূর্ববর্তী পৃষ্ঠা"
          >
            <ChevronLeft className="size-4" aria-hidden /> পূর্ববর্তী
          </Button>
          <span className="px-3 text-sm font-medium text-muted-foreground">
            পৃষ্ঠা {toBn(page)} / {toBn(totalPages)}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            aria-label="পরবর্তী পৃষ্ঠা"
          >
            পরবর্তী <ChevronRight className="size-4" aria-hidden />
          </Button>
        </nav>
      )}
    </div>
  );
}
