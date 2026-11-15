"use client";

/**
 * /admin/users — Super Admin user management (§S3-4): list, create, edit,
 * activate/deactivate, delete — all with Bengali confirmations + toasts.
 */
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, PowerOff, Trash2, UserRoundCog } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { formatBnDateTime } from "@/lib/bangla";
import { ROLES, ROLE_LABELS_BN, type Role } from "@/lib/rbac";
import { cn } from "@/lib/utils";

type AdminUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
};

type UserFormState = {
  id: number | null;
  name: string;
  email: string;
  password: string;
  role: Role;
  isActive: boolean;
};

const EMPTY_FORM: UserFormState = { id: null, name: "", email: "", password: "", role: "EDITOR", isActive: true };

export function UsersView({ currentUserId }: { currentUserId: number }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState<UserFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<AdminUser | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AdminUser | null>(null);

  const { data, isLoading } = useQuery<{ users: AdminUser[] }>({
    queryKey: ["admin-users"],
    queryFn: async () => {
      const res = await fetch("/api/admin/users");
      if (!res.ok) throw new Error("তালিকা আনা যায়নি");
      return res.json();
    },
  });

  const users = data?.users ?? [];
  const activeSuperAdmins = useMemo(
    () => users.filter((u) => u.role === "SUPER_ADMIN" && u.isActive).length,
    [users],
  );

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ["admin-users"] });
  }

  function ok(title: string) {
    toast({ title, description: "সফল হয়েছে।" });
  }
  function fail(message?: string) {
    toast({ title: message ?? "সমস্যা হয়েছে — আবার চেষ্টা করুন।", variant: "destructive" });
  }

  const createMutation = useMutation({
    mutationFn: async (payload: Omit<UserFormState, "id">) => {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error);
      return json;
    },
    onSuccess: () => {
      invalidate();
      setCreateOpen(false);
      ok("নতুন ব্যবহারকারী যোগ হয়েছে");
    },
    onError: (e: Error) => fail(e.message),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: Record<string, unknown> }) => {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error);
      return json;
    },
    onSuccess: () => {
      invalidate();
      setEditOpen(false);
      ok("তথ্য হালনাগাদ হয়েছে");
    },
    onError: (e: Error) => fail(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error);
      return json;
    },
    onSuccess: () => {
      invalidate();
      ok("ব্যবহারকারী মুছে ফেলা হয়েছে");
    },
    onError: (e: Error) => fail(e.message),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: number; isActive: boolean }) => {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error);
      return json;
    },
    onSuccess: (_v, vars) => {
      invalidate();
      ok(vars.isActive ? "ব্যবহারকারী সক্রিয় করা হয়েছে" : "ব্যবহারকারী নিষ্ক্রিয় করা হয়েছে");
    },
    onError: (e: Error) => fail(e.message),
  });

  function openCreate() {
    setForm(EMPTY_FORM);
    setFormError(null);
    setCreateOpen(true);
  }

  function openEdit(user: AdminUser) {
    setForm({ id: user.id, name: user.name, email: user.email, password: "", role: user.role as Role, isActive: user.isActive });
    setFormError(null);
    setEditOpen(true);
  }

  function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    createMutation.mutate({
      name: form.name,
      email: form.email,
      password: form.password,
      role: form.role,
      isActive: form.isActive,
    });
  }

  function submitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.id) return;
    setFormError(null);
    const payload: Record<string, unknown> = { name: form.name, email: form.email, role: form.role, isActive: form.isActive };
    if (form.password) payload.password = form.password;
    updateMutation.mutate({ id: form.id, payload });
  }

  const busyCreate = createMutation.isPending;
  const busyEdit = updateMutation.isPending;
  const lastSuperAdminLocked = (user: AdminUser) => user.role === "SUPER_ADMIN" && user.isActive && activeSuperAdmins <= 1;

  const roleSelect = (value: Role, onChange: (r: Role) => void) => (
    <Select value={value} onValueChange={(v) => onChange(v as Role)}>
      <SelectTrigger className="w-full bg-white" aria-label="ভূমিকা">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {ROLES.map((role) => (
          <SelectItem key={role} value={role}>{ROLE_LABELS_BN[role]}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const userFormFields = (isEdit: boolean) => (
    <>
      <div className="space-y-1.5">
        <Label htmlFor="u-name">নাম</Label>
        <Input id="u-name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required placeholder="পূর্ণ নাম" className="bg-white" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="u-email">ইমেইল</Label>
        <Input id="u-email" type="email" dir="ltr" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} required placeholder="name@fabss.org.bd" className="bg-white" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="u-password">{isEdit ? "নতুন পাসওয়ার্ড (ঐচ্ছিক)" : "পাসওয়ার্ড"}</Label>
        <Input
          id="u-password"
          type="password"
          dir="ltr"
          value={form.password}
          onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
          required={!isEdit}
          minLength={isEdit ? undefined : 8}
          placeholder={isEdit ? "অপরিবর্তিত রাখতে খালি রাখুন" : "কমপক্ষে ৮ অক্ষর"}
          className="bg-white"
          autoComplete="new-password"
        />
      </div>
      <div className="space-y-1.5">
        <Label>ভূমিকা</Label>
        {roleSelect(form.role, (role) => setForm((f) => ({ ...f, role })))}
      </div>
      <div className="flex items-center justify-between rounded-lg border border-border p-3">
        <div>
          <p className="text-sm font-medium">অ্যাকাউন্ট সক্রিয়</p>
          <p className="text-xs text-muted-foreground">নিষ্ক্রিয় ব্যবহারকারী লগইন করতে পারবেন না।</p>
        </div>
        <Switch
          checked={form.isActive}
          onCheckedChange={(checked) => setForm((f) => ({ ...f, isActive: checked }))}
          aria-label="অ্যাকাউন্ট সক্রিয়"
        />
      </div>
    </>
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">ব্যবহারকারী ও ভূমিকা</h1>
          <p className="text-sm text-muted-foreground">প্রশাসক অ্যাকাউন্ট তৈরি, সম্পাদনা ও ভূমিকা নির্ধারণ (শুধু প্রধান প্রশাসক)।</p>
        </div>
        <Button onClick={openCreate} className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2">
          <Plus className="size-4" aria-hidden /> নতুন ব্যবহারকারী
        </Button>
      </header>

      <div className="rounded-xl border border-border bg-card shadow-sm">
        <div className="max-h-[65vh] overflow-y-auto admin-scroll">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>নাম</TableHead>
                <TableHead className="hidden sm:table-cell">ইমেইল</TableHead>
                <TableHead>ভূমিকা</TableHead>
                <TableHead>অবস্থা</TableHead>
                <TableHead className="hidden md:table-cell">সর্বশেষ লগইন</TableHead>
                <TableHead className="text-right">অ্যাকশন</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-sm text-muted-foreground">
                    লোড হচ্ছে…
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-sm text-muted-foreground">
                    কোনো ব্যবহারকারী নেই।
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => {
                  const isSelf = user.id === currentUserId;
                  const locked = lastSuperAdminLocked(user) || isSelf;
                  return (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                            <UserRoundCog className="size-4" aria-hidden />
                          </span>
                          <span>
                            {user.name}
                            {isSelf && <span className="ml-1.5 text-xs text-muted-foreground">(আপনি)</span>}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-muted-foreground" dir="ltr">{user.email}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="border-primary/25 text-primary">{ROLE_LABELS_BN[user.role as Role] ?? user.role}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={cn(
                            user.isActive
                              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100"
                              : "bg-stone-200 text-stone-600 hover:bg-stone-200",
                          )}
                        >
                          {user.isActive ? "সক্রিয়" : "নিষ্ক্রিয়"}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                        {user.lastLoginAt ? formatBnDateTime(user.lastLoginAt) : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1.5">
                          <Button variant="ghost" size="icon" aria-label="সম্পাদনা" title="সম্পাদনা" onClick={() => openEdit(user)}>
                            <Pencil className="size-4" aria-hidden />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={user.isActive ? "নিষ্ক্রিয় করুন" : "সক্রিয় করুন"}
                            title={locked ? (isSelf ? "নিজেকে নিষ্ক্রিয় করা যাবে না" : "শেষ সক্রিয় প্রধান প্রশাসক") : user.isActive ? "নিষ্ক্রিয় করুন" : "সক্রিয় করুন"}
                            disabled={locked && user.isActive}
                            onClick={() => setConfirmToggle(user)}
                          >
                            <PowerOff className={cn("size-4", locked && user.isActive && "text-muted-foreground/50")} aria-hidden />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="মুছে ফেলুন"
                            title={locked ? (isSelf ? "নিজেকে মুছা যাবে না" : "শেষ সক্রিয় প্রধান প্রশাসক") : "মুছে ফেলুন"}
                            disabled={(user.role === "SUPER_ADMIN" && user.isActive && activeSuperAdmins <= 1) || isSelf}
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => setConfirmDelete(user)}
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>নতুন ব্যবহারকারী</DialogTitle>
            <DialogDescription>নতুন প্রশাসক অ্যাকাউন্টের তথ্য দিন।</DialogDescription>
          </DialogHeader>
          <form onSubmit={submitCreate} className="space-y-4">
            {userFormFields(false)}
            {createMutation.isError && (
              <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{(createMutation.error as Error).message}</p>
            )}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>বাতিল</Button>
              <Button type="submit" disabled={busyCreate} className="bg-primary hover:bg-primary/90 text-primary-foreground">
                {busyCreate ? "তৈরি হচ্ছে…" : "তৈরি করুন"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>ব্যবহারকারী সম্পাদনা</DialogTitle>
            <DialogDescription>তথ্য হালনাগাদ করুন; পাসওয়ার্ড অপরিবর্তিত রাখতে খালি রাখুন।</DialogDescription>
          </DialogHeader>
          <form onSubmit={submitEdit} className="space-y-4">
            {userFormFields(true)}
            {updateMutation.isError && (
              <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{(updateMutation.error as Error).message}</p>
            )}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>বাতিল</Button>
              <Button type="submit" disabled={busyEdit} className="bg-primary hover:bg-primary/90 text-primary-foreground">
                {busyEdit ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Toggle confirm */}
      <AlertDialog open={!!confirmToggle} onOpenChange={(open) => !open && setConfirmToggle(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmToggle?.isActive ? "নিষ্ক্রিয় করার নিশ্চিতকরণ" : "সক্রিয় করার নিশ্চিতকরণ"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmToggle?.isActive
                ? `"${confirmToggle?.name}" নিষ্ক্রিয় করলে তিনি আর প্রশাসক প্যানেলে লগইন করতে পারবেন না। অ্যাকাউন্টের তথ্য অপরিবর্তিত থাকবে।`
                : `"${confirmToggle?.name}" আবার সক্রিয় করা হবে এবং তিনি লগইন করতে পারবেন।`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>বাতিল</AlertDialogCancel>
            <AlertDialogAction
              className={cn(confirmToggle?.isActive && "bg-destructive text-white hover:bg-destructive/90")}
              onClick={() => {
                if (confirmToggle) toggleMutation.mutate({ id: confirmToggle.id, isActive: !confirmToggle.isActive });
              }}
            >
              নিশ্চিত করুন
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete confirm */}
      <AlertDialog open={!!confirmDelete} onOpenChange={(open) => !open && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>ব্যবহারকারী মুছে ফেলার নিশ্চিতকরণ</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmDelete?.name} স্থায়ীভাবে মুছে ফেলা হবে। তাঁর কার্যক্রম লগ সংরক্ষিত থাকবে, কিন্তু অ্যাকাউন্ট আর ফিরিয়ে আনা যাবে না। নিশ্চিত?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>বাতিল</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                if (confirmDelete) deleteMutation.mutate(confirmDelete.id);
              }}
            >
              <Trash2 className="size-4" aria-hidden /> মুছে ফেলুন
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
