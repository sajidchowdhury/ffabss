"use client";

/**
 * Admin dashboard — 8 live stat cards, complaints-by-status bar chart and
 * recent activity (§4.2 / S3). Numbers come straight from the DB via
 * GET /api/admin/dashboard.
 */
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CheckCircle2,
  Clock3,
  Inbox,
  Megaphone,
  Network,
  UserCheck,
  UserRound,
  UserX,
  type LucideIcon,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBnDateTime, toBn } from "@/lib/bangla";
import { cn } from "@/lib/utils";

type DashboardData = {
  stats: {
    totalMembers: number;
    activeMembers: number;
    inactiveMembers: number;
    committeeMembers: number;
    publishedNotices: number;
    newComplaints: number;
    pendingComplaints: number;
    resolvedComplaints: number;
  };
  complaintsByStatus: { status: string; count: number }[];
  recentActivity: {
    id: number;
    action: string;
    description: string | null;
    createdAt: string;
    userName: string;
  }[];
};

const STATUS_LABELS_BN: Record<string, string> = {
  NEW: "নতুন",
  UNDER_REVIEW: "পর্যালোচনাধীন",
  IN_PROGRESS: "কার্যক্রমে",
  RESOLVED: "সমাধান",
  CLOSED: "বন্ধ",
};

const ACTION_BADGE_CLASSES: Record<string, string> = {
  LOGIN: "bg-emerald-100 text-emerald-800",
  LOGOUT: "bg-stone-200 text-stone-700",
  USER_CREATE: "bg-amber-100 text-amber-800",
  USER_UPDATE: "bg-amber-100 text-amber-800",
  USER_DELETE: "bg-red-100 text-red-700",
  UPLOAD: "bg-teal-100 text-teal-800",
};

type StatDef = {
  key: keyof DashboardData["stats"];
  labelBn: string;
  icon: LucideIcon;
  accent: string;
};

const STAT_DEFS: StatDef[] = [
  { key: "totalMembers", labelBn: "মোট সদস্য", icon: UserRound, accent: "bg-primary/10 text-primary" },
  { key: "activeMembers", labelBn: "সক্রিয় সদস্য", icon: UserCheck, accent: "bg-emerald-100 text-emerald-700" },
  { key: "inactiveMembers", labelBn: "নিষ্ক্রিয় সদস্য", icon: UserX, accent: "bg-stone-200 text-stone-600" },
  { key: "committeeMembers", labelBn: "কার্যনির্বাহী সদস্য", icon: Network, accent: "bg-amber-100 text-amber-700" },
  { key: "publishedNotices", labelBn: "প্রকাশিত নোটিশ", icon: Megaphone, accent: "bg-teal-100 text-teal-700" },
  { key: "newComplaints", labelBn: "নতুন অভিযোগ", icon: Inbox, accent: "bg-red-100 text-red-600" },
  { key: "pendingComplaints", labelBn: "চলমান অভিযোগ", icon: Clock3, accent: "bg-amber-100 text-amber-700" },
  { key: "resolvedComplaints", labelBn: "সমাধান হয়েছে", icon: CheckCircle2, accent: "bg-emerald-100 text-emerald-700" },
];

export function DashboardView() {
  const { data, isLoading, isError, error } = useQuery<DashboardData>({
    queryKey: ["admin-dashboard"],
    queryFn: async () => {
      const res = await fetch("/api/admin/dashboard");
      if (!res.ok) throw new Error("ড্যাশবোর্ড ডেটা আনা যায়নি");
      return res.json();
    },
    refetchInterval: 60_000,
  });

  if (isLoading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <Skeleton className="h-9 w-56" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-xl" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-destructive">
          {error instanceof Error ? error.message : "ড্যাশবোর্ড ডেটা আনা যায়নি।"}
        </CardContent>
      </Card>
    );
  }

  const chartData = data.complaintsByStatus.map((row) => ({
    name: STATUS_LABELS_BN[row.status] ?? row.status,
    count: row.count,
  }));
  const hasComplaints = data.complaintsByStatus.some((row) => row.count > 0);

  return (
    <div className="space-y-7">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">সারসংক্ষেপ</h1>
        <p className="text-sm text-muted-foreground">সমিতির বর্তমান অবস্থা এক নজরে — সব সংখ্যা সরাসরি ডেটাবেস থেকে।</p>
      </header>

      {/* 8 stat cards */}
      <section aria-label="পরিসংখ্যান">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
          {STAT_DEFS.map((stat) => {
            const value = data.stats[stat.key];
            return (
              <Card key={stat.key} className="border-border/70 shadow-sm hover:shadow-md transition-shadow">
                <CardContent className="p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-2">
                    <span className={cn("flex size-9 items-center justify-center rounded-lg", stat.accent)}>
                      <stat.icon className="size-4.5" aria-hidden />
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{toBn(value)}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">{stat.labelBn}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2 sm:gap-6">
        {/* Complaints chart */}
        <Card className="border-border/70 shadow-sm">
          <CardContent className="p-4 sm:p-6">
            <h2 className="font-heading text-lg font-semibold">অভিযোগের অবস্থা অনুযায়ী</h2>
            <div className="mt-4 h-56 sm:h-64">
              {hasComplaints ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: "var(--muted)" }}
                      contentStyle={{ borderRadius: 12, border: "1px solid var(--border)", fontSize: 13 }}
                      formatter={(value) => [toBn(Number(value)), "সংখ্যা"]}
                    />
                    <Bar dataKey="count" fill="var(--primary)" radius={[6, 6, 0, 0]} maxBarSize={42} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center rounded-lg bg-muted/40 text-sm text-muted-foreground">
                  এখনো কোনো অভিযোগ জমা হয়নি।
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recent activity */}
        <Card className="border-border/70 shadow-sm">
          <CardContent className="p-4 sm:p-6">
            <h2 className="font-heading text-lg font-semibold">সাম্প্রতিক কার্যক্রম</h2>
            {data.recentActivity.length === 0 ? (
              <div className="mt-4 flex h-56 items-center justify-center rounded-lg bg-muted/40 text-sm text-muted-foreground">
                এখনো কোনো কার্যক্রম নেই।
              </div>
            ) : (
              <ol className="mt-4 space-y-3 max-h-64 overflow-y-auto pr-1 admin-scroll">
                {data.recentActivity.map((log) => (
                  <li key={log.id} className="flex gap-3 rounded-lg border border-border/60 p-3">
                    <span
                      className={cn(
                        "h-fit shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold",
                        ACTION_BADGE_CLASSES[log.action] ?? "bg-muted text-muted-foreground",
                      )}
                    >
                      {log.action}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm leading-snug text-foreground">{log.description ?? log.action}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatBnDateTime(log.createdAt)} · {log.userName}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
