"use client";

/**
 * AccountSubHeadsView — sub-heads under one income/expense head (Phase 3).
 * Create/edit dialog, delete guard (blocked while entries exist), Bengali
 * counts and activity logging on the server.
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
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { toBn } from "@/lib/bangla";
import { accountSubHeadCreateSchema, accountSubHeadPatchSchema } from "@/lib/validation";
import { ArrowLeft, Loader2, Pencil, Plus, Trash2 } from "lucide-react";

type SubHeadRow = {
  id: number;
  headId: number;
  nameBn: string;
  code: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
  entryCount: number;
};

type SubHeadForm = {
  nameBn: string;
  code: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
};

const EMPTY_FORM: SubHeadForm = { nameBn: "", code: "", description: "", sortOrder: 1, isActive: true };

export function AccountSubHeadsView({ headId }: { headId: number }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SubHeadRow | null>(null);
  const [deleting, setDeleting] = useState<SubHeadRow | null>(null);
  const [form, setForm] = useState<SubHeadForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery<{
    head: { id: number; nameBn: string; type: string; isActive: boolean };
    subheads: SubHeadRow[];
  }>({
    queryKey: ["admin-account-subheads", headId],
    queryFn: async () => {
      const res = await fetch(`/api/admin/accounts/heads/${headId}/subheads`);
      if (!res.ok) throw new Error("সাব-হেডের তালিকা আনা যায়নি");
      return (await res.json()) as {
        head: { id: number; nameBn: string; type: string; isActive: boolean };
        subheads: SubHeadRow[];
      };
    },
  });

  const subheads = data?.subheads ?? [];
  const nextSortOrder = subheads.length > 0 ? Math.max(...subheads.map((row) => row.sortOrder)) + 1 : 1;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-account-subheads", headId] });
    queryClient.invalidateQueries({ queryKey: ["admin-account-heads"] });
  };

  const saveMutation = useMutation({
    mutationFn: async ({ id, body }: { id?: number; body: unknown }) => {
      const res = await fetch(id ? `/api/admin/accounts/subheads/${id}` : `/api/admin/accounts/heads/${headId}/subheads`, {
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
      toast({ title: variables.id ? "সাব-হেড হালনাগাদ হয়েছে" : "সাব-হেড যোগ হয়েছে" });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/admin/accounts/subheads/${id}`, { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "মুছে ফেলা যায়নি।");
    },
    onSuccess: () => {
      setDeleting(null);
      invalidate();
      toast({ title: "সাব-হেড মুছে ফেলা হয়েছে" });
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

  function openEdit(row: SubHeadRow) {
    setEditing(row);
    setForm({
      nameBn: row.nameBn,
      code: row.code,
      description: row.description,
      sortOrder: row.sortOrder,
      isActive: row.isActive,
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
      ? accountSubHeadPatchSchema.safeParse(payload)
      : accountSubHeadCreateSchema.safeParse({ ...payload, headId });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "মান সঠিক নয়।");
      return;
    }

    setFormError(null);
    saveMutation.mutate({ id: editing?.id, body: editing ? payload : { ...payload, headId } });
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden /> সাব-হেডের তালিকা লোড হচ্ছে…
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>সাব-হেডের তালিকা আনা যায়নি — পৃষ্ঠাটি রিফ্রেশ করে আবার চেষ্টা করুন।</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
          <Link href="/admin/accounts/heads">
            <ArrowLeft className="size-4" aria-hidden /> খাতের তালিকায় ফিরে যান
          </Link>
        </Button>
        <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">সাব-হেড ব্যবস্থাপনা</h1>
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{data.head.nameBn}</span> খাতের নিচে সাব-হেড তৈরি ও সম্পাদনা করুন।
        </p>
      </header>

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">মোট: {toBn(subheads.length)}টি</p>
        <Button onClick={openCreate} className="bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus className="size-4" aria-hidden /> নতুন সাব-হেড
        </Button>
      </div>

      {subheads.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          এই খাতের নিচে এখনো কোনো সাব-হেড নেই।
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-14">ক্রম</TableHead>
                <TableHead>সাব-হেডের নাম</TableHead>
                <TableHead>কোড</TableHead>
                <TableHead className="text-center">এন্ট্রি</TableHead>
                <TableHead>স্ট্যাটাস</TableHead>
                <TableHead className="text-right">কার্যক্রম</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {subheads.map((row, index) => (
                <TableRow key={row.id}>
                  <TableCell className="text-muted-foreground">{toBn(index + 1)}</TableCell>
                  <TableCell>
                    <div className="font-medium text-foreground">{row.nameBn}</div>
                    {row.description && (
                      <div className="max-w-md truncate text-xs text-muted-foreground">{row.description}</div>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{row.code || "—"}</TableCell>
                  <TableCell className="text-center">{toBn(row.entryCount)}</TableCell>
                  <TableCell>
                    <Badge
                      variant={row.isActive ? "default" : "secondary"}
                      className={row.isActive ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100" : ""}
                    >
                      {row.isActive ? "সক্রিয়" : "নিষ্ক্রিয়"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(row)} aria-label="সম্পাদনা">
                        <Pencil className="size-4" aria-hidden />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleting(row)}
                        disabled={row.entryCount > 0}
                        title={row.entryCount > 0 ? "এই সাব-হেডে এন্ট্রি আছে — মুছে ফেলা যাবে না" : "মুছে ফেলুন"}
                        aria-label="মুছে ফেলুন"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={(open) => !open && setDialogOpen(false)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "সাব-হেড সম্পাদনা" : "নতুন সাব-হেড"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="account-subhead-name">সাব-হেডের নাম</Label>
              <Input
                id="account-subhead-name"
                value={form.nameBn}
                onChange={(e) => setForm({ ...form, nameBn: e.target.value })}
                placeholder="যেমন: মাসিক চাঁদা"
                className="bg-white"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="account-subhead-code">কোড (ঐচ্ছিক)</Label>
                <Input
                  id="account-subhead-code"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="যেমন: SUB-01"
                  className="bg-white"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="account-subhead-order">ক্রম</Label>
                <Input
                  id="account-subhead-order"
                  type="number"
                  min={0}
                  value={form.sortOrder}
                  onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                  className="bg-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="account-subhead-description">বিবরণ (ঐচ্ছিক)</Label>
              <Textarea
                id="account-subhead-description"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="সাব-হেডের সংক্ষিপ্ত বিবরণ"
                className="bg-white"
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
              <div>
                <p className="text-sm font-medium text-foreground">সক্রিয়</p>
                <p className="text-xs text-muted-foreground">নিষ্ক্রিয় সাব-হেড এন্ট্রি ফর্মে দেখা যাবে না।</p>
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
            <AlertDialogTitle>সাব-হেড মুছে ফেলবেন?</AlertDialogTitle>
            <AlertDialogDescription>
              "{deleting?.nameBn}" মুছে ফেলা হবে। এই সাব-হেডে এন্ট্রি থাকলে মুছে ফেলা যাবে না — সেক্ষেত্রে সাব-হেডটি নিষ্ক্রিয় করুন।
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
