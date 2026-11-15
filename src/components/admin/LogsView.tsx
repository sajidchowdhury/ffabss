"use client";

/**
 * /admin/logs — paginated activity viewer with action filter + free-text
 * search (§S3-5). Bengali digits/dates throughout.
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatBnDateTime, toBn } from "@/lib/bangla";
import { cn } from "@/lib/utils";

type LogRow = {
  id: number;
  action: string;
  description: string | null;
  ipAddress: string | null;
  createdAt: string;
  userName: string | null;
};

type LogsResponse = {
  items: LogRow[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

const ACTION_LABELS_BN: Record<string, string> = {
  LOGIN: "লগইন",
  LOGOUT: "লগআউট",
  USER_CREATE: "ব্যবহারকারী তৈরি",
  USER_UPDATE: "ব্যবহারকারী হালনাগাদ",
  USER_DELETE: "ব্যবহারকারী মুছে ফেলা",
  UPLOAD: "ফাইল আপলোড",
};

const ACTION_BADGE_CLASSES: Record<string, string> = {
  LOGIN: "bg-emerald-100 text-emerald-800 hover:bg-emerald-100",
  LOGOUT: "bg-stone-200 text-stone-700 hover:bg-stone-200",
  USER_CREATE: "bg-amber-100 text-amber-800 hover:bg-amber-100",
  USER_UPDATE: "bg-amber-100 text-amber-800 hover:bg-amber-100",
  USER_DELETE: "bg-red-100 text-red-700 hover:bg-red-100",
  UPLOAD: "bg-teal-100 text-teal-800 hover:bg-teal-100",
};

const ACTION_FILTERS = ["LOGIN", "LOGOUT", "USER_CREATE", "USER_UPDATE", "USER_DELETE", "UPLOAD"] as const;

export function LogsView() {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<string>("all");
  const [q, setQ] = useState("");
  const [submittedQ, setSubmittedQ] = useState("");

  const params = new URLSearchParams({ page: String(page), pageSize: "15" });
  if (action !== "all") params.set("action", action);
  if (submittedQ) params.set("q", submittedQ);

  const { data, isLoading, isError } = useQuery<LogsResponse>({
    queryKey: ["admin-logs", page, action, submittedQ],
    queryFn: async () => {
      const res = await fetch(`/api/admin/activity-logs?${params.toString()}`);
      if (!res.ok) throw new Error("লগ আনা যায়নি");
      return res.json();
    },
    placeholderData: (prev) => prev,
  });

  function search(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setSubmittedQ(q.trim());
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">কার্যক্রম লগ</h1>
        <p className="text-sm text-muted-foreground">প্রশাসকদের সব কার্যক্রমের নিরাপত্তা রেকর্ড — সময়, কর্ম ও IP সহ।</p>
      </header>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Select
          value={action}
          onValueChange={(v) => {
            setPage(1);
            setAction(v);
          }}
        >
          <SelectTrigger className="w-full sm:w-56 bg-card" aria-label="কার্যক্রম ফিল্টার">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">সব কার্যক্রম</SelectItem>
            {ACTION_FILTERS.map((a) => (
              <SelectItem key={a} value={a}>{ACTION_LABELS_BN[a] ?? a}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <form onSubmit={search} className="flex gap-2 flex-1">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="বিবরণে খুঁজুন…"
              className="pl-9 bg-card"
              aria-label="লগ খুঁজুন"
            />
          </div>
          <Button type="submit" variant="outline" className="shrink-0">খুঁজুন</Button>
        </form>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border bg-card shadow-sm">
        <div className="max-h-[60vh] overflow-y-auto admin-scroll">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-44">সময়</TableHead>
                <TableHead>কর্ম</TableHead>
                <TableHead>বিবরণ</TableHead>
                <TableHead className="hidden sm:table-cell">ব্যবহারকারী</TableHead>
                <TableHead className="hidden md:table-cell">IP</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-28 text-center text-sm text-muted-foreground">লোড হচ্ছে…</TableCell>
                </TableRow>
              ) : isError ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-28 text-center text-sm text-destructive">লগ আনা যায়নি।</TableCell>
                </TableRow>
              ) : !data || data.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-28 text-center text-sm text-muted-foreground">
                    এই ফিল্টারে কোনো কার্যক্রম পাওয়া যায়নি।
                  </TableCell>
                </TableRow>
              ) : (
                data.items.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="text-sm text-muted-foreground whitespace-nowrap">{formatBnDateTime(log.createdAt)}</TableCell>
                    <TableCell>
                      <Badge className={cn("font-semibold", ACTION_BADGE_CLASSES[log.action] ?? "")}>
                        {ACTION_LABELS_BN[log.action] ?? log.action}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">{log.description ?? "—"}</TableCell>
                    <TableCell className="hidden sm:table-cell text-sm">{log.userName ?? "—"}</TableCell>
                    <TableCell className="hidden md:table-cell text-xs text-muted-foreground" dir="ltr">{log.ipAddress ?? "—"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
          <p className="text-sm text-muted-foreground">
            মোট {toBn(data?.total ?? 0)} টি রেকর্ড — পৃষ্ঠা {toBn(data?.page ?? 1)}/{toBn(data?.totalPages ?? 1)}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={(data?.page ?? 1) <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              <ChevronLeft className="size-4" aria-hidden /> আগের
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={(data?.page ?? 1) >= (data?.totalPages ?? 1)}
              onClick={() => setPage((p) => p + 1)}
            >
              পরের <ChevronRight className="size-4" aria-hidden />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
