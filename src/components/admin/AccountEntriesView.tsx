"use client";

/**
 * AccountEntriesView — income/expense entry panel (Phase 4).
 * Separate page per type, create dialog with cascading head/sub-head selects,
 * voucher number generated server-side, and a simple paginated list.
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { formatBnDateOnly, formatTaka, toBn, toEnDigits, todayIsoInDhaka } from "@/lib/bangla";
import { accountEntryCreateWithTypeSchema } from "@/lib/validation-accounts";
import { Loader2, Plus } from "lucide-react";

type EntryType = "INCOME" | "EXPENSE";
type PaymentMode = "CASH" | "BANK" | "BKASH";

type HeadOption = { id: number; nameBn: string; type: string; isActive: boolean };
type SubHeadOption = { id: number; headId: number; nameBn: string; isActive: boolean };

type EntryRow = {
  id: number;
  voucherNo: string;
  type: string;
  headId: number;
  headNameBn: string;
  subHeadId: number | null;
  subHeadNameBn: string;
  amount: string;
  entryDate: string;
  remarks: string;
  paymentMode: string;
};

type EntriesResponse = {
  entries: EntryRow[];
  total: number;
  page: number;
  pageSize: number;
  totalAmount: string;
};

const MODE_LABELS: Record<PaymentMode, string> = {
  CASH: "নগদ",
  BANK: "ব্যাংক",
  BKASH: "বিকাশ",
};

const MODES: PaymentMode[] = ["CASH", "BANK", "BKASH"];

export function AccountEntriesView({ type }: { type: EntryType }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({
    headId: "",
    subHeadId: "none",
    amount: "",
    entryDate: todayIsoInDhaka(),
    remarks: "",
    paymentMode: "CASH" as PaymentMode,
  });

  const isIncome = type === "INCOME";

  const { data: headsData } = useQuery<{ heads: HeadOption[] }>({
    queryKey: ["admin-account-heads"],
    queryFn: async () => {
      const res = await fetch("/api/admin/accounts/heads");
      if (!res.ok) throw new Error("খাতের তালিকা আনা যায়নি");
      return (await res.json()) as { heads: HeadOption[] };
    },
  });
  const activeHeads = (headsData?.heads ?? []).filter((head) => head.type === type && head.isActive);

  const { data: subHeadsData } = useQuery<{ subheads: SubHeadOption[] }>({
    queryKey: ["admin-account-subheads", form.headId],
    queryFn: async () => {
      const res = await fetch(`/api/admin/accounts/heads/${form.headId}/subheads`);
      if (!res.ok) throw new Error("সাব-হেডের তালিকা আনা যায়নি");
      return (await res.json()) as { subheads: SubHeadOption[] };
    },
    enabled: dialogOpen && !!form.headId,
  });
  const activeSubHeads = (subHeadsData?.subheads ?? []).filter((row) => row.isActive);

  const { data, isLoading, isError } = useQuery<EntriesResponse>({
    queryKey: ["admin-account-entries", type, page],
    queryFn: async () => {
      const res = await fetch(`/api/admin/accounts/entries?type=${type}&page=${page}&pageSize=15`);
      if (!res.ok) throw new Error("এন্ট্রির তালিকা আনা যায়নি");
      return (await res.json()) as EntriesResponse;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: unknown) => {
      const res = await fetch("/api/admin/accounts/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; entry?: EntryRow };
      if (!res.ok) throw new Error(json.error ?? "সংরক্ষণ করা যায়নি।");
      return json;
    },
    onSuccess: (data) => {
      setDialogOpen(false);
      setPage(1);
      queryClient.invalidateQueries({ queryKey: ["admin-account-entries", type] });
      toast({
        title: "এন্ট্রি সংরক্ষিত হয়েছে",
        description: data.entry ? `ভাউচার নম্বর: ${data.entry.voucherNo}` : undefined,
      });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  function openCreate() {
    setForm({
      headId: "",
      subHeadId: "none",
      amount: "",
      entryDate: todayIsoInDhaka(),
      remarks: "",
      paymentMode: "CASH",
    });
    setFormError(null);
    setDialogOpen(true);
  }

  function submit() {
    const payload = {
      type,
      headId: Number(form.headId),
      subHeadId: form.subHeadId === "none" ? null : Number(form.subHeadId),
      amount: Number(toEnDigits(form.amount)),
      entryDate: form.entryDate,
      remarks: form.remarks,
      paymentMode: form.paymentMode,
    };
    const parsed = accountEntryCreateWithTypeSchema.safeParse(payload);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "মান সঠিক নয়।");
      return;
    }
    setFormError(null);
    saveMutation.mutate(payload);
  }

  const entries = data?.entries ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">
            {isIncome ? "আয়ের এন্ট্রি" : "ব্যয়ের এন্ট্রি"}
          </h1>
          <Badge variant={isIncome ? "default" : "destructive"}>{isIncome ? "আয়" : "ব্যয়"}</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          {isIncome
            ? "সদস্য চাঁদা, দান বা অন্যান্য আয়ের এন্ট্রি করুন।"
            : "বেতন, ভাড়া, যাতায়াত বা অন্যান্য ব্যয়ের এন্ট্রি করুন।"}{" "}
          ভাউচার নম্বর স্বয়ংক্রিয়ভাবে তৈরি হবে।
        </p>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          মোট: {toBn(data?.total ?? 0)}টি · মোট পরিমাণ: {formatTaka(data?.totalAmount ?? "0")}
        </p>
        <Button onClick={openCreate} className="bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus className="size-4" aria-hidden /> নতুন এন্ট্রি
        </Button>
      </div>

      {isLoading ? (
        <div className="flex min-h-[30vh] items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-5 animate-spin" aria-hidden /> এন্ট্রির তালিকা লোড হচ্ছে…
        </div>
      ) : isError ? (
        <Alert variant="destructive">
          <AlertDescription>এন্ট্রির তালিকা আনা যায়নি — পৃষ্ঠাটি রিফ্রেশ করে আবার চেষ্টা করুন।</AlertDescription>
        </Alert>
      ) : entries.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          এখনো কোনো {isIncome ? "আয়ের" : "ব্যয়ের"} এন্ট্রি নেই।
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>তারিখ</TableHead>
                <TableHead>ভাউচার</TableHead>
                <TableHead>খাত / সাব-হেড</TableHead>
                <TableHead>বিবরণ</TableHead>
                <TableHead>মাধ্যম</TableHead>
                <TableHead className="text-right">পরিমাণ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="whitespace-nowrap">{formatBnDateOnly(entry.entryDate)}</TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-xs">{entry.voucherNo}</TableCell>
                  <TableCell>
                    <div className="font-medium text-foreground">{entry.headNameBn}</div>
                    {entry.subHeadNameBn && (
                      <div className="text-xs text-muted-foreground">{entry.subHeadNameBn}</div>
                    )}
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-muted-foreground">{entry.remarks || "—"}</TableCell>
                  <TableCell className="whitespace-nowrap">{MODE_LABELS[entry.paymentMode as PaymentMode] ?? entry.paymentMode}</TableCell>
                  <TableCell className="whitespace-nowrap text-right font-medium">{formatTaka(entry.amount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {data && data.total > data.pageSize && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            পৃষ্ঠা {toBn(page)} / {toBn(totalPages)}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              আগে
            </Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              পরে
            </Button>
          </div>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={(open) => !open && setDialogOpen(false)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{isIncome ? "নতুন আয়ের এন্ট্রি" : "নতুন ব্যয়ের এন্ট্রি"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="entry-head">খাত</Label>
              <Select
                value={form.headId || undefined}
                onValueChange={(value) => setForm({ ...form, headId: value, subHeadId: "none" })}
              >
                <SelectTrigger id="entry-head" className="w-full bg-white">
                  <SelectValue placeholder="খাত নির্বাচন করুন" />
                </SelectTrigger>
                <SelectContent>
                  {activeHeads.map((head) => (
                    <SelectItem key={head.id} value={String(head.id)}>
                      {head.nameBn}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="entry-subhead">সাব-হেড (ঐচ্ছিক)</Label>
              <Select
                value={form.subHeadId || "none"}
                onValueChange={(value) => setForm({ ...form, subHeadId: value })}
                disabled={!form.headId}
              >
                <SelectTrigger id="entry-subhead" className="w-full bg-white">
                  <SelectValue placeholder="সাব-হেড নির্বাচন করুন" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">কোনো সাব-হেড নেই</SelectItem>
                  {activeSubHeads.map((row) => (
                    <SelectItem key={row.id} value={String(row.id)}>
                      {row.nameBn}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="entry-amount">পরিমাণ (৳)</Label>
                <Input
                  id="entry-amount"
                  inputMode="decimal"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  placeholder="যেমন: ১৫০০.৫০"
                  className="bg-white"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="entry-date">তারিখ</Label>
                <Input
                  id="entry-date"
                  type="date"
                  max={todayIsoInDhaka()}
                  value={form.entryDate}
                  onChange={(e) => setForm({ ...form, entryDate: e.target.value })}
                  className="bg-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>মাধ্যম</Label>
              <RadioGroup
                value={form.paymentMode}
                onValueChange={(value) => setForm({ ...form, paymentMode: value as PaymentMode })}
                className="grid grid-cols-3 gap-3"
              >
                {MODES.map((mode) => (
                  <Label
                    key={mode}
                    htmlFor={`entry-mode-${mode}`}
                    className="flex items-center gap-2 rounded-lg border p-3 text-sm font-normal"
                  >
                    <RadioGroupItem value={mode} id={`entry-mode-${mode}`} />
                    {MODE_LABELS[mode]}
                  </Label>
                ))}
              </RadioGroup>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="entry-remarks">বিবরণ (ঐচ্ছিক)</Label>
              <Textarea
                id="entry-remarks"
                rows={3}
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                placeholder="এন্ট্রির সংক্ষিপ্ত বিবরণ"
                className="bg-white"
              />
            </div>

            {formError && <p className="text-sm font-medium text-destructive">{formError}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setDialogOpen(false)}>
              বাতিল
            </Button>
            <Button type="button" onClick={submit} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
