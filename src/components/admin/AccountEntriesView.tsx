"use client";

/**
 * AccountEntriesView — income/expense entry panel (Phases 4–5).
 * Filters, paginated list, create/edit dialog, soft delete, and totals.
 * Voucher numbers and INCOME/EXPENSE type are immutable after creation.
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import { accountEntryPatchSchema } from "@/lib/validation";
import { accountEntryCreateWithTypeSchema } from "@/lib/validation-accounts";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";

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

type Filters = {
  dateFrom: string;
  dateTo: string;
  headId: string;
  subHeadId: string;
  paymentMode: string;
  q: string;
};

const EMPTY_FILTERS: Filters = {
  dateFrom: "",
  dateTo: "",
  headId: "",
  subHeadId: "",
  paymentMode: "",
  q: "",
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
  const [draftFilters, setDraftFilters] = useState<Filters>(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<Filters>(EMPTY_FILTERS);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<EntryRow | null>(null);
  const [deleting, setDeleting] = useState<EntryRow | null>(null);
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
  const typeHeads = (headsData?.heads ?? []).filter((head) => head.type === type);
  const activeHeads = typeHeads.filter((head) => head.isActive);
  const headOptions = editing
    ? activeHeads.concat(typeHeads.filter((head) => head.id === editing.headId && !head.isActive))
    : activeHeads;

  const { data: filterSubHeadsData } = useQuery<{ subheads: SubHeadOption[] }>({
    queryKey: ["admin-account-subheads", draftFilters.headId],
    queryFn: async () => {
      const res = await fetch(`/api/admin/accounts/heads/${draftFilters.headId}/subheads`);
      if (!res.ok) throw new Error("সাব-হেডের তালিকা আনা যায়নি");
      return (await res.json()) as { subheads: SubHeadOption[] };
    },
    enabled: !!draftFilters.headId,
  });
  const filterSubHeads = filterSubHeadsData?.subheads ?? [];

  const { data: formSubHeadsData } = useQuery<{ subheads: SubHeadOption[] }>({
    queryKey: ["admin-account-subheads", form.headId],
    queryFn: async () => {
      const res = await fetch(`/api/admin/accounts/heads/${form.headId}/subheads`);
      if (!res.ok) throw new Error("সাব-হেডের তালিকা আনা যায়নি");
      return (await res.json()) as { subheads: SubHeadOption[] };
    },
    enabled: dialogOpen && !!form.headId,
  });
  const formSubHeads = formSubHeadsData?.subheads ?? [];
  const activeFormSubHeads = formSubHeads.filter((row) => row.isActive);
  const subHeadOptions =
    editing?.subHeadId && !activeFormSubHeads.some((row) => row.id === editing.subHeadId)
      ? activeFormSubHeads.concat(formSubHeads.filter((row) => row.id === editing.subHeadId))
      : activeFormSubHeads;

  const { data, isLoading, isError } = useQuery<EntriesResponse>({
    queryKey: ["admin-account-entries", type, page, appliedFilters],
    queryFn: async () => {
      const params = new URLSearchParams({ type, page: String(page), pageSize: "15" });
      if (appliedFilters.dateFrom) params.set("dateFrom", appliedFilters.dateFrom);
      if (appliedFilters.dateTo) params.set("dateTo", appliedFilters.dateTo);
      if (appliedFilters.headId) params.set("headId", appliedFilters.headId);
      if (appliedFilters.subHeadId) params.set("subHeadId", appliedFilters.subHeadId);
      if (appliedFilters.paymentMode) params.set("paymentMode", appliedFilters.paymentMode);
      if (appliedFilters.q) params.set("q", appliedFilters.q);
      const res = await fetch(`/api/admin/accounts/entries?${params.toString()}`);
      if (!res.ok) throw new Error("এন্ট্রির তালিকা আনা যায়নি");
      return (await res.json()) as EntriesResponse;
    },
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-account-entries", type] });
    queryClient.invalidateQueries({ queryKey: ["admin-account-heads"] });
  };

  const saveMutation = useMutation({
    mutationFn: async ({ id, body }: { id?: number; body: unknown }) => {
      const res = await fetch(id ? `/api/admin/accounts/entries/${id}` : "/api/admin/accounts/entries", {
        method: id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; entry?: EntryRow };
      if (!res.ok) throw new Error(json.error ?? "সংরক্ষণ করা যায়নি।");
      return json;
    },
    onSuccess: (data, variables) => {
      setDialogOpen(false);
      setPage(1);
      invalidate();
      toast({
        title: variables.id ? "এন্ট্রি হালনাগাদ হয়েছে" : "এন্ট্রি সংরক্ষিত হয়েছে",
        description: data.entry ? `ভাউচার নম্বর: ${data.entry.voucherNo}` : undefined,
      });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/admin/accounts/entries/${id}`, { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "মুছে ফেলা যায়নি।");
    },
    onSuccess: () => {
      setDeleting(null);
      if (entries.length === 1 && page > 1) setPage((p) => p - 1);
      invalidate();
      toast({ title: "এন্ট্রি মুছে ফেলা হয়েছে" });
    },
    onError: (e: Error) => {
      setDeleting(null);
      toast({ title: e.message, variant: "destructive" });
    },
  });

  function openCreate() {
    setEditing(null);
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

  function openEdit(entry: EntryRow) {
    setEditing(entry);
    setForm({
      headId: String(entry.headId),
      subHeadId: entry.subHeadId ? String(entry.subHeadId) : "none",
      amount: entry.amount,
      entryDate: entry.entryDate,
      remarks: entry.remarks,
      paymentMode: entry.paymentMode as PaymentMode,
    });
    setFormError(null);
    setDialogOpen(true);
  }

  function submit() {
    const payload = {
      headId: Number(form.headId),
      subHeadId: form.subHeadId === "none" ? null : Number(form.subHeadId),
      amount: Number(toEnDigits(form.amount)),
      entryDate: form.entryDate,
      remarks: form.remarks,
      paymentMode: form.paymentMode,
    };
    const parsed = editing
      ? accountEntryPatchSchema.safeParse(payload)
      : accountEntryCreateWithTypeSchema.safeParse({ ...payload, type });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "মান সঠিক নয়।");
      return;
    }

    setFormError(null);
    saveMutation.mutate({ id: editing?.id, body: editing ? payload : { ...payload, type } });
  }

  function applyFilters() {
    setAppliedFilters(draftFilters);
    setPage(1);
  }

  function resetFilters() {
    setDraftFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
    setPage(1);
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

      <div className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="filter-date-from">শুরুর তারিখ</Label>
          <Input
            id="filter-date-from"
            type="date"
            max={todayIsoInDhaka()}
            value={draftFilters.dateFrom}
            onChange={(e) => setDraftFilters({ ...draftFilters, dateFrom: e.target.value })}
            className="bg-white"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="filter-date-to">শেষ তারিখ</Label>
          <Input
            id="filter-date-to"
            type="date"
            max={todayIsoInDhaka()}
            value={draftFilters.dateTo}
            onChange={(e) => setDraftFilters({ ...draftFilters, dateTo: e.target.value })}
            className="bg-white"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="filter-head">খাত</Label>
          <Select
            value={draftFilters.headId || "all"}
            onValueChange={(value) =>
              setDraftFilters({ ...draftFilters, headId: value === "all" ? "" : value, subHeadId: "" })
            }
          >
            <SelectTrigger id="filter-head" className="w-full bg-white">
              <SelectValue placeholder="সব খাত" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">সব খাত</SelectItem>
              {typeHeads.map((head) => (
                <SelectItem key={head.id} value={String(head.id)}>
                  {head.nameBn}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="filter-subhead">সাব-হেড</Label>
          <Select
            value={draftFilters.subHeadId || "all"}
            onValueChange={(value) =>
              setDraftFilters({ ...draftFilters, subHeadId: value === "all" ? "" : value })
            }
            disabled={!draftFilters.headId}
          >
            <SelectTrigger id="filter-subhead" className="w-full bg-white">
              <SelectValue placeholder="সব সাব-হেড" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">সব সাব-হেড</SelectItem>
              {filterSubHeads.map((row) => (
                <SelectItem key={row.id} value={String(row.id)}>
                  {row.nameBn}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="filter-mode">মাধ্যম</Label>
          <Select
            value={draftFilters.paymentMode || "all"}
            onValueChange={(value) =>
              setDraftFilters({ ...draftFilters, paymentMode: value === "all" ? "" : value })
            }
          >
            <SelectTrigger id="filter-mode" className="w-full bg-white">
              <SelectValue placeholder="সব মাধ্যম" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">সব মাধ্যম</SelectItem>
              {MODES.map((mode) => (
                <SelectItem key={mode} value={mode}>
                  {MODE_LABELS[mode]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="filter-q">খুঁজুন</Label>
          <Input
            id="filter-q"
            value={draftFilters.q}
            onChange={(e) => setDraftFilters({ ...draftFilters, q: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter") applyFilters();
            }}
            placeholder="ভাউচার বা বিবরণ"
            className="bg-white"
          />
        </div>
        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3">
          <Button type="button" onClick={applyFilters} variant="outline">
            ফিল্টার করুন
          </Button>
          <Button type="button" onClick={resetFilters} variant="ghost">
            রিসেট
          </Button>
        </div>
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
          এই ফিল্টারে কোনো {isIncome ? "আয়ের" : "ব্যয়ের"} এন্ট্রি পাওয়া যায়নি।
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
                <TableHead className="text-right">কার্যক্রম</TableHead>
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
                  <TableCell className="whitespace-nowrap">
                    {MODE_LABELS[entry.paymentMode as PaymentMode] ?? entry.paymentMode}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right font-medium">{formatTaka(entry.amount)}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(entry)} aria-label="সম্পাদনা">
                        <Pencil className="size-4" aria-hidden />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleting(entry)}
                        aria-label="মুছে ফেলুন"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              <TableRow className="bg-muted/40 font-medium">
                <TableCell colSpan={5} className="text-right">
                  মোট
                </TableCell>
                <TableCell className="text-right">{formatTaka(data?.totalAmount ?? "0")}</TableCell>
                <TableCell />
              </TableRow>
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
            <DialogTitle>
              {editing ? "এন্ট্রি সম্পাদনা" : isIncome ? "নতুন আয়ের এন্ট্রি" : "নতুন ব্যয়ের এন্ট্রি"}
            </DialogTitle>
          </DialogHeader>
          {editing && (
            <p className="text-sm text-muted-foreground">
              ভাউচার: <span className="font-mono">{editing.voucherNo}</span>
            </p>
          )}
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
                  {headOptions.map((head) => (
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
                  {subHeadOptions.map((row) => (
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

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>এন্ট্রি মুছে ফেলবেন?</AlertDialogTitle>
            <AlertDialogDescription>
              "{deleting?.voucherNo}" ভাউচারটি মুছে ফেলা হবে। মুছে ফেলা এন্ট্রি রিপোর্টে আর দেখা যাবে না, তবে কার্যক্রম লগে রেকর্ড থাকবে।
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>বাতিল</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleting && deleteMutation.mutate(deleting.id)}
              disabled={deleteMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? "মুছে ফেলা হচ্ছে…" : "মুছে ফেলুন"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
