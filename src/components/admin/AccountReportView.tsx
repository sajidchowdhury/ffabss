"use client";

/**
 * AccountReportView — date-wise income/expense statement.
 * Opening balance is per payment mode; daily rows combine all modes and carry
 * a running balance. Per-mode summary is always shown.
 */
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatBnDateOnly, formatTaka, todayIsoInDhaka } from "@/lib/bangla";
import { cn } from "@/lib/utils";
import { Loader2, Printer } from "lucide-react";

type ModeReport = {
  mode: string;
  label: string;
  opening: string;
  income: string;
  expense: string;
  closing: string;
};

type DayRow = {
  date: string;
  income: string;
  expense: string;
  balance: string;
};

type ReportResponse = {
  from: string;
  to: string;
  openingDate: string;
  opening: { cash: string; bank: string; bkash: string; total: string };
  totals: { income: string; expense: string; closing: string };
  modes: ModeReport[];
  days: DayRow[];
};

type Preset = "today" | "month" | "year" | "custom";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function monthRange(): { from: string; to: string } {
  const today = todayIsoInDhaka();
  const [year, month] = today.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { from: `${year}-${pad(month)}-01`, to: `${year}-${pad(month)}-${pad(lastDay)}` };
}

function yearRange(): { from: string; to: string } {
  const year = todayIsoInDhaka().slice(0, 4);
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

function SummaryCard({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl border p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-xl font-semibold", tone)}>{value}</p>
    </div>
  );
}

export function AccountReportView({
  initialFrom,
  initialTo,
}: {
  initialFrom?: string;
  initialTo?: string;
} = {}) {
  const initial =
    initialFrom && initialTo ? { from: initialFrom, to: initialTo } : monthRange();
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [draftFrom, setDraftFrom] = useState(initial.from);
  const [draftTo, setDraftTo] = useState(initial.to);
  const [preset, setPreset] = useState<Preset>(initialFrom && initialTo ? "custom" : "month");
  const [dateError, setDateError] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery<ReportResponse>({
    queryKey: ["admin-account-report", from, to],
    queryFn: async () => {
      const res = await fetch(`/api/admin/accounts/report?from=${from}&to=${to}`);
      const json = (await res.json().catch(() => ({}))) as ReportResponse & { error?: string };
      if (!res.ok) throw new Error(json.error ?? "প্রতিবেদন আনা যায়নি");
      return json;
    },
  });

  function applyPreset(next: Preset) {
    setPreset(next);
    let range = { from: draftFrom, to: draftTo };
    if (next === "today") {
      const today = todayIsoInDhaka();
      range = { from: today, to: today };
    } else if (next === "month") {
      range = monthRange();
    } else if (next === "year") {
      range = yearRange();
    }
    setDraftFrom(range.from);
    setDraftTo(range.to);
    setFrom(range.from);
    setTo(range.to);
    setDateError(null);
  }

  function applyCustom() {
    if (!draftFrom || !draftTo) {
      setDateError("শুরু ও শেষ তারিখ দিন।");
      return;
    }
    if (draftFrom > draftTo) {
      setDateError("শুরুর তারিখ শেষ তারিখের আগে হতে হবে।");
      return;
    }
    setDateError(null);
    setFrom(draftFrom);
    setTo(draftTo);
    setPreset("custom");
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden /> প্রতিবেদন তৈরি হচ্ছে…
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>প্রতিবেদন আনা যায়নি — পৃষ্ঠাটি রিফ্রেশ করে আবার চেষ্টা করুন।</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">আয়-ব্যয় প্রতিবেদন</h1>
        <p className="text-sm text-muted-foreground">
          সময়কাল: {formatBnDateOnly(data.from)} – {formatBnDateOnly(data.to)} · হিসাব শুরুর তারিখ: {" "}
          {data.openingDate ? formatBnDateOnly(data.openingDate) : "নির্ধারণ করা হয়নি"}
        </p>
      </header>

      <div className="space-y-3 rounded-xl border p-4">
        <div className="flex flex-wrap gap-2">
          <Button variant={preset === "today" ? "default" : "outline"} size="sm" onClick={() => applyPreset("today")}>
            আজ
          </Button>
          <Button variant={preset === "month" ? "default" : "outline"} size="sm" onClick={() => applyPreset("month")}>
            এই মাস
          </Button>
          <Button variant={preset === "year" ? "default" : "outline"} size="sm" onClick={() => applyPreset("year")}>
            এই বছর
          </Button>
          <Button variant={preset === "custom" ? "default" : "outline"} size="sm" onClick={() => setPreset("custom")}>
            কাস্টম
          </Button>
          <div className="ml-auto flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={`/admin/accounts/report/print?from=${from}&to=${to}`}>
                <Printer className="size-4" aria-hidden /> প্রিন্ট
              </Link>
            </Button>
            <Button asChild variant="link" size="sm">
              <Link href="/admin/accounts/settings">সেটিংস বদলান</Link>
            </Button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="report-from">শুরুর তারিখ</Label>
            <Input
              id="report-from"
              type="date"
              max={todayIsoInDhaka()}
              value={draftFrom}
              onChange={(e) => {
                setDraftFrom(e.target.value);
                setPreset("custom");
              }}
              className="bg-white"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="report-to">শেষ তারিখ</Label>
            <Input
              id="report-to"
              type="date"
              max={todayIsoInDhaka()}
              value={draftTo}
              onChange={(e) => {
                setDraftTo(e.target.value);
                setPreset("custom");
              }}
              className="bg-white"
            />
          </div>
          <div className="flex items-end">
            <Button type="button" onClick={applyCustom} className="w-full bg-primary text-primary-foreground hover:bg-primary/90">
              প্রতিবেদন দেখুন
            </Button>
          </div>
        </div>
        {dateError && <p className="text-sm font-medium text-destructive">{dateError}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard label="প্রারম্ভিক ব্যালেন্স" value={formatTaka(data.opening.total)} />
        <SummaryCard label="মোট আয়" value={formatTaka(data.totals.income)} tone="text-emerald-700" />
        <SummaryCard label="মোট ব্যয়" value={formatTaka(data.totals.expense)} tone="text-red-700" />
        <SummaryCard label="সমাপনী ব্যালেন্স" value={formatTaka(data.totals.closing)} tone="text-primary" />
      </div>

      <div className="overflow-x-auto rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>তারিখ</TableHead>
              <TableHead className="text-right">আয়</TableHead>
              <TableHead className="text-right">ব্যয়</TableHead>
              <TableHead className="text-right">ব্যালেন্স</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow className="bg-muted/40">
              <TableCell className="font-medium">প্রারম্ভিক ব্যালেন্স</TableCell>
              <TableCell colSpan={2} />
              <TableCell className="text-right font-medium">{formatTaka(data.opening.total)}</TableCell>
            </TableRow>
            {data.days.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                  এই সময়কালে কোনো এন্ট্রি নেই।
                </TableCell>
              </TableRow>
            ) : (
              data.days.map((day) => (
                <TableRow key={day.date}>
                  <TableCell>{formatBnDateOnly(day.date)}</TableCell>
                  <TableCell className="text-right text-emerald-700">
                    {Number(day.income) === 0 ? "—" : formatTaka(day.income)}
                  </TableCell>
                  <TableCell className="text-right text-red-700">
                    {Number(day.expense) === 0 ? "—" : formatTaka(day.expense)}
                  </TableCell>
                  <TableCell className="text-right font-medium">{formatTaka(day.balance)}</TableCell>
                </TableRow>
              ))
            )}
            <TableRow className="bg-muted/40 font-medium">
              <TableCell>মোট</TableCell>
              <TableCell className="text-right text-emerald-700">{formatTaka(data.totals.income)}</TableCell>
              <TableCell className="text-right text-red-700">{formatTaka(data.totals.expense)}</TableCell>
              <TableCell className="text-right">{formatTaka(data.totals.closing)}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <div className="overflow-x-auto rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>মাধ্যম</TableHead>
              <TableHead className="text-right">প্রারম্ভিক</TableHead>
              <TableHead className="text-right">আয়</TableHead>
              <TableHead className="text-right">ব্যয়</TableHead>
              <TableHead className="text-right">সমাপনী</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.modes.map((mode) => (
              <TableRow key={mode.mode}>
                <TableCell className="font-medium">{mode.label}</TableCell>
                <TableCell className="text-right">{formatTaka(mode.opening)}</TableCell>
                <TableCell className="text-right text-emerald-700">{formatTaka(mode.income)}</TableCell>
                <TableCell className="text-right text-red-700">{formatTaka(mode.expense)}</TableCell>
                <TableCell className="text-right font-medium">{formatTaka(mode.closing)}</TableCell>
              </TableRow>
            ))}
            <TableRow className="bg-muted/40 font-medium">
              <TableCell>মোট</TableCell>
              <TableCell className="text-right">{formatTaka(data.opening.total)}</TableCell>
              <TableCell className="text-right text-emerald-700">{formatTaka(data.totals.income)}</TableCell>
              <TableCell className="text-right text-red-700">{formatTaka(data.totals.expense)}</TableCell>
              <TableCell className="text-right">{formatTaka(data.totals.closing)}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
