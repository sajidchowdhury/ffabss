"use client";

/**
 * ComplaintsView — §S12-b complaints table.
 * Status/count chips + filters: search (tracking ID, name, phone, business,
 * description), category, status, date range. Initial status arrives from
 * the URL (?status=NEW / ?status=RESOLVED sidebar shortcuts). Rows link to
 * the detail workspace; complaints are never hard-deleted (§S12).
 */
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { formatBnDateTime, toBn } from "@/lib/bangla";
import {
  COMPLAINT_STATUS_LABELS_BN,
  COMPLAINT_STATUSES,
  type ComplaintStatus,
} from "@/lib/validation";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  Paperclip,
  Search,
  UserRound,
} from "lucide-react";

export type AdminComplaint = {
  id: number;
  trackingId: string;
  name: string;
  phone: string;
  businessName: string | null;
  categoryNameBn: string;
  categoryId: number;
  status: ComplaintStatus;
  assignedToName: string | null;
  hasAttachment: boolean;
  createdAt: string;
  updatedAt: string;
};

type ListResponse = {
  complaints: AdminComplaint[];
  total: number;
  counts: Record<ComplaintStatus, number>;
  grandTotal: number;
  page: number;
  totalPages: number;
};

type CategoryOption = { id: number; nameBn: string };

const STATUS_STYLES: Record<ComplaintStatus, string> = {
  NEW: "bg-gold/15 text-gold border-gold/40",
  UNDER_REVIEW: "bg-secondary text-secondary-foreground border-border",
  IN_PROGRESS: "bg-primary/10 text-primary border-primary/30",
  RESOLVED: "bg-emerald-600/10 text-emerald-700 border-emerald-600/30",
  CLOSED: "bg-muted text-muted-foreground border-border",
};

const bnCount = (n: number) => toBn(n);

function ComplaintsViewInner() {
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get("status");
  const validInitial = COMPLAINT_STATUSES.includes(initialStatus as ComplaintStatus)
    ? (initialStatus as ComplaintStatus)
    : "all";

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [status, setStatus] = useState<string>(validInitial);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const queryKey = useMemo(
    () => ["admin-complaints", { search, categoryId, status, dateFrom, dateTo, page }],
    [search, categoryId, status, dateFrom, dateTo, page],
  );

  const { data, isLoading, isError } = useQuery<ListResponse>({
    queryKey,
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set("page", String(page));
      if (search) params.set("q", search);
      if (categoryId !== "all") params.set("categoryId", categoryId);
      if (status !== "all") params.set("status", status);
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);
      const res = await fetch(`/api/admin/complaints?${params.toString()}`);
      if (!res.ok) throw new Error("অভিযোগের তালিকা আনা যায়নি");
      return (await res.json()) as ListResponse;
    },
  });

  const { data: categoriesData } = useQuery<{ categories: CategoryOption[] }>({
    queryKey: ["complaint-categories"],
    queryFn: async () => {
      const res = await fetch("/api/admin/complaints/categories");
      if (!res.ok) throw new Error("ক্যাটাগরি আনা যায়নি");
      return (await res.json()) as { categories: CategoryOption[] };
    },
  });
  const categories = categoriesData?.categories ?? [];

  const complaints = data?.complaints ?? [];
  const totalPages = data?.totalPages ?? 1;
  const counts = data?.counts;
  const grandTotal = data?.grandTotal ?? 0;

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden /> অভিযোগের তালিকা লোড হচ্ছে…
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>অভিযোগের তালিকা আনা যায়নি — পৃষ্ঠাটি রিফ্রেশ করে আবার চেষ্টা করুন।</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">সকল অভিযোগ</h1>
        <p className="text-sm text-muted-foreground">
          জনসমক্ষ থেকে জমা হওয়া অভিযোগ এখানে ব্যবস্থাপনা করুন — অবস্থা পরিবর্তন, দায়িত্ব বণ্টন ও অভ্যন্তরীণ নোট রাখুন। অভিযোগকারীর তথ্য গোপনীয় (§6.2)।
        </p>
      </header>

      {/* Status count chips */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="অবস্থা অনুযায়ী সংখ্যা">
        <button
          type="button"
          onClick={() => {
            setStatus("all");
            setPage(1);
          }}
          className={cn(
            "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors",
            status === "all" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-gold/50",
          )}
        >
          সব <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs">{bnCount(grandTotal)}</span>
        </button>
        {COMPLAINT_STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setStatus(s);
              setPage(1);
            }}
            className={cn(
              "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors",
              status === s ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-gold/50",
            )}
            aria-pressed={status === s}
          >
            {COMPLAINT_STATUS_LABELS_BN[s]}{" "}
            <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs">{bnCount(counts?.[s] ?? 0)}</span>
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ট্র্যাকিং আইডি, নাম, মোবাইল বা বিবরণ দিয়ে খুঁজুন…"
              className="bg-white pl-9"
              aria-label="অভিযোগ খুঁজুন"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 lg:w-auto">
            <Select
              value={categoryId}
              onValueChange={(v) => {
                setCategoryId(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full bg-white lg:w-44" aria-label="ধরন ফিল্টার">
                <SelectValue placeholder="ধরন" />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                <SelectItem value="all">সব ধরন</SelectItem>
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
              <SelectTrigger className="w-full bg-white lg:w-44" aria-label="অবস্থা ফিল্টার">
                <SelectValue placeholder="অবস্থা" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">সব অবস্থা</SelectItem>
                {COMPLAINT_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {COMPLAINT_STATUS_LABELS_BN[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="date-from" className="text-xs text-muted-foreground">শুরুর তারিখ</Label>
            <Input
              id="date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="h-10 w-44 bg-white"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="date-to" className="text-xs text-muted-foreground">শেষ তারিখ</Label>
            <Input
              id="date-to"
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="h-10 w-44 bg-white"
            />
          </div>
          {(dateFrom || dateTo) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setDateFrom("");
                setDateTo("");
                setPage(1);
              }}
              className="min-h-11 text-muted-foreground"
            >
              তারিখ মুছুন
            </Button>
          )}
        </div>
      </div>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        মোট <strong className="font-bold text-foreground">{bnCount(data.total)}</strong>টি অভিযোগ পাওয়া গেছে
      </p>

      {complaints.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          কোনো অভিযোগ পাওয়া যায়নি। ফিল্টার বদলে দেখুন।
        </div>
      ) : (
        <ul className="space-y-3">
          {complaints.map((complaint) => (
            <li
              key={complaint.id}
              className="rounded-xl border border-border bg-card p-4 shadow-sm transition-colors hover:border-gold/40"
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold", STATUS_STYLES[complaint.status])}>
                      {COMPLAINT_STATUS_LABELS_BN[complaint.status]}
                    </span>
                    {complaint.hasAttachment && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                        <Paperclip className="size-3" aria-hidden /> অ্যাটাচমেন্ট
                      </span>
                    )}
                  </div>
                  <p dir="ltr" className="mt-2 font-mono text-sm font-bold tracking-wider text-primary">
                    {complaint.trackingId}
                  </p>
                  <h2 className="mt-0.5 font-heading text-[17px] font-bold leading-snug text-foreground">
                    {complaint.name}
                    {complaint.businessName && (
                      <span className="ml-2 text-sm font-medium text-muted-foreground">({complaint.businessName})</span>
                    )}
                  </h2>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground/80">{complaint.categoryNameBn}</span>
                    <span dir="ltr" className="font-mono">{complaint.phone}</span>
                    <span>{formatBnDateTime(complaint.createdAt)}</span>
                    {complaint.assignedToName && (
                      <span className="inline-flex items-center gap-1">
                        <UserRound className="size-3" aria-hidden /> {complaint.assignedToName}
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex lg:justify-end">
                  <Button asChild variant="outline" size="sm" className="min-h-11">
                    <Link href={`/admin/complaints/${complaint.id}`}>
                      <Eye className="size-4" aria-hidden /> বিস্তারিত ও কর্মপ্রবাহ
                    </Link>
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <nav className="flex items-center justify-center gap-2 pt-2" aria-label="পৃষ্ঠা পরিবর্তন">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} aria-label="পূর্ববর্তী পৃষ্ঠা">
            <ChevronLeft className="size-4" aria-hidden /> পূর্ববর্তী
          </Button>
          <span className="px-3 text-sm font-medium text-muted-foreground">
            পৃষ্ঠা {bnCount(page)} / {bnCount(totalPages)}
          </span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} aria-label="পরবর্তী পৃষ্ঠা">
            পরবর্তী <ChevronRight className="size-4" aria-hidden />
          </Button>
        </nav>
      )}
    </div>
  );
}

export function ComplaintsView() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-5 animate-spin" aria-hidden /> লোড হচ্ছে…
        </div>
      }
    >
      <ComplaintsViewInner />
    </Suspense>
  );
}
