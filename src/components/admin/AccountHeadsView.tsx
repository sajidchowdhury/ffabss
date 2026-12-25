"use client";

/**
 * AccountHeadsView — income/expense head manager (Phase 2).
 * Two tabs, create/edit dialog, delete guard (blocked while a head has
 * sub-heads or entries), Bengali counts and activity logging on the server.
 */
import { useState } from "react";
import Link from "next/link";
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
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { toBn } from "@/lib/bangla";
import { accountHeadCreateSchema, accountHeadPatchSchema } from "@/lib/validation";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";

type HeadType = "INCOME" | "EXPENSE";

type AccountHeadRow = {
  id: number;
  type: string;
  nameBn: string;
  code: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
  subHeadCount: number;
  entryCount: number;
};

type HeadForm = {
  nameBn: string;
  code: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
};

const EMPTY_FORM: HeadForm = { nameBn: "", code: "", description: "", sortOrder: 1, isActive: true };

export function AccountHeadsView() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<HeadType>("INCOME");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AccountHeadRow | null>(null);
  const [deleting, setDeleting] = useState<AccountHeadRow | null>(null);
  const [form, setForm] = useState<HeadForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery<{ heads: AccountHeadRow[] }>({
    queryKey: ["admin-account-heads"],
    queryFn: async () => {
      const res = await fetch("/api/admin/accounts/heads");
      if (!res.ok) throw new Error("খাতের তালিকা আনা যায়নি");
      return (await res.json()) as { heads: AccountHeadRow[] };
    },
  });

  const heads = data?.heads ?? [];
  const visible = heads.filter((head) => head.type === tab);
  const nextSortOrder = visible.length > 0 ? Math.max(...visible.map((head) => head.sortOrder)) + 1 : 1;

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin-account-heads"] });

  const saveMutation = useMutation({
    mutationFn: async ({ id, body }: { id?: number; body: unknown }) => {
      const res = await fetch(id ? `/api/admin/accounts/heads/${id}` : "/api/admin/accounts/heads", {
        method: id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "সংরক্ষণ করা যায়নি।");
      return json;
    },
    onSuccess: (_data, variables) => {
      setDialogOpen(false);
      invalidate();
      toast({ title: variables.id ? "খাত হালনাগাদ হয়েছে" : "খাত যোগ হয়েছে" });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/admin/accounts/heads/${id}`, { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "মুছে ফেলা যায়নি।");
    },
    onSuccess: () => {
      setDeleting(null);
      invalidate();
      toast({ title: "খাত মুছে ফেলা হয়েছে" });
    },
    onError: (e: Error) => {
      setDeleting(null);
      toast({ title: e.message, variant: "destructive" });
    },
  });

  function openCreate() {
    setEditing(null);
    setForm({ ...EMPTY_FORM, sortOrder: nextSortOrder });
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(head: AccountHeadRow) {
    setEditing(head);
    setForm({
      nameBn: head.nameBn,
      code: head.code,
      description: head.description,
      sortOrder: head.sortOrder,
      isActive: head.isActive,
    });
    setFormError(null);
    setDialogOpen(true);
  }

  function submit() {
    const payload = {
      nameBn: form.nameBn,
      code: form.code,
      description: form.description,
      sortOrder: form.sortOrder,
      isActive: form.isActive,
    };
    const parsed = editing
      ? accountHeadPatchSchema.safeParse(payload)
      : accountHeadCreateSchema.safeParse({ ...payload, type: tab });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "মান সঠিক নয়।");
      return;
    }

    setFormError(null);
    saveMutation.mutate({ id: editing?.id, body: editing ? payload : { ...payload, type: tab } });
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden /> খাতের তালিকা লোড হচ্ছে…
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>খাতের তালিকা আনা যায়নি — পৃষ্ঠাটি রিফ্রেশ করে আবার চেষ্টা করুন।</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">খাত ব্যবস্থাপনা</h1>
        <p className="text-sm text-muted-foreground">
          আয় ও ব্যয়ের খাত এখানে তৈরি ও সম্পাদনা করুন। খাতের নিচে সাব-হেড যোগ করা যায়; ব্যবহৃত খাত মুছে ফেলা যাবে না।
        </p>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={tab} onValueChange={(value) => setTab(value as HeadType)}>
          <TabsList>
            <TabsTrigger value="INCOME">আয়ের খাত</TabsTrigger>
            <TabsTrigger value="EXPENSE">ব্যয়ের খাত</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-3">
          <p className="text-sm text-muted-foreground">মোট: {toBn(visible.length)}টি</p>
          <Button onClick={openCreate} className="bg-primary text-primary-foreground hover:bg-primary/90">
            <Plus className="size-4" aria-hidden /> নতুন খাত
          </Button>
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          এই ট্যাবে এখনো কোনো খাত নেই।
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-14">ক্রম</TableHead>
                <TableHead>খাতের নাম</TableHead>
                <TableHead>কোড</TableHead>
                <TableHead className="text-center">সাব-হেড</TableHead>
                <TableHead className="text-center">এন্ট্রি</TableHead>
                <TableHead>স্ট্যাটাস</TableHead>
                <TableHead className="text-right">কার্যক্রম</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((head, index) => {
                const used = head.subHeadCount > 0 || head.entryCount > 0;
                return (
                  <TableRow key={head.id}>
                    <TableCell className="text-muted-foreground">{toBn(index + 1)}</TableCell>
                    <TableCell>
                      <div className="font-medium text-foreground">{head.nameBn}</div>
                      {head.description && (
                        <div className="max-w-md truncate text-xs text-muted-foreground">{head.description}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{head.code || "—"}</TableCell>
                    <TableCell className="text-center">{toBn(head.subHeadCount)}</TableCell>
                    <TableCell className="text-center">{toBn(head.entryCount)}</TableCell>
                    <TableCell>
                      <Badge
                        variant={head.isActive ? "default" : "secondary"}
                        className={head.isActive ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100" : ""}
                      >
                        {head.isActive ? "সক্রিয়" : "নিষ্ক্রিয়"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button asChild variant="outline" size="sm">
                          <Link href={`/admin/accounts/heads/${head.id}`}>সাব-হেড</Link>
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => openEdit(head)} aria-label="সম্পাদনা">
                          <Pencil className="size-4" aria-hidden />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleting(head)}
                          disabled={used}
                          title={used ? "এই খাতে সাব-হেড বা এন্ট্রি আছে — মুছে ফেলা যাবে না" : "মুছে ফেলুন"}
                          aria-label="মুছে ফেলুন"
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={(open) => !open && setDialogOpen(false)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? "খাত সম্পাদনা" : `নতুন ${tab === "INCOME" ? "আয়ের" : "ব্যয়ের"} খাত`}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="account-head-name">খাতের নাম</Label>
              <Input
                id="account-head-name"
                value={form.nameBn}
                onChange={(e) => setForm({ ...form, nameBn: e.target.value })}
                placeholder={tab === "INCOME" ? "যেমন: সদস্য চাঁদা" : "যেমন: অফিস ভাড়া"}
                className="bg-white"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="account-head-code">কোড (ঐচ্ছিক)</Label>
                <Input
                  id="account-head-code"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="যেমন: INC-01"
                  className="bg-white"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="account-head-order">ক্রম</Label>
                <Input
                  id="account-head-order"
                  type="number"
                  min={0}
                  value={form.sortOrder}
                  onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                  className="bg-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="account-head-description">বিবরণ (ঐচ্ছিক)</Label>
              <Textarea
                id="account-head-description"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="খাতের সংক্ষিপ্ত বিবরণ"
                className="bg-white"
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
              <div>
                <p className="text-sm font-medium text-foreground">সক্রিয়</p>
                <p className="text-xs text-muted-foreground">নিষ্ক্রিয় খাত এন্ট্রি ফর্মে দেখা যাবে না।</p>
              </div>
              <Switch checked={form.isActive} onCheckedChange={(checked) => setForm({ ...form, isActive: checked })} />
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
            <AlertDialogTitle>খাত মুছে ফেলবেন?</AlertDialogTitle>
            <AlertDialogDescription>
              "{deleting?.nameBn}" মুছে ফেলা হবে। এই খাতে সাব-হেড বা এন্ট্রি থাকলে মুছে ফেলা যাবে না — সেক্ষেত্রে খাতটি নিষ্ক্রিয় করুন।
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
