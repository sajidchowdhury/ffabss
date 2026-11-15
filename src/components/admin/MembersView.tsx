"use client";

/**
 * MembersView — §S9 rich member table + create/edit form.
 * Filters: search (name/business/code), category, status, featured.
 * Row actions: edit, feature toggle, activate/deactivate (soft removal —
 * members are never hard-deleted). memberCode is server-generated, so the
 * create dialog shows "স্বয়ংক্রিয়ভাবে তৈরি হবে" instead of a code input.
 */
import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { ImageField } from "@/components/admin/image-field";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { memberCreateSchema } from "@/lib/validation";
import { toBn } from "@/lib/bangla";
import { ChevronLeft, ChevronRight, Loader2, Pencil, Plus, Search, Star, Power } from "lucide-react";

const FALLBACK_PHOTO = "/images/placeholder-avatar.png";

export type AdminMember = {
  id: number;
  memberCode: string;
  name: string;
  businessName: string | null;
  businessType: string | null;
  categoryId: number;
  categoryNameBn: string;
  businessAddress: string | null;
  phone: string | null;
  whatsapp: string | null;
  description: string | null;
  photoPath: string | null;
  businessPhotoPath: string | null;
  status: "ACTIVE" | "INACTIVE";
  isFeatured: boolean;
  showPhone: boolean;
  showWhatsapp: boolean;
  showAddress: boolean;
  committeeLinkCount: number;
  createdAt: string;
};

export type AdminMemberCategory = { id: number; nameBn: string; sortOrder: number; memberCount: number };

type MemberForm = {
  name: string;
  businessName: string;
  businessType: string;
  categoryId: string;
  businessAddress: string;
  phone: string;
  whatsapp: string;
  description: string;
  photoPath: string;
  businessPhotoPath: string;
  status: "ACTIVE" | "INACTIVE";
  isFeatured: boolean;
  showPhone: boolean;
  showWhatsapp: boolean;
  showAddress: boolean;
};

const EMPTY_FORM: MemberForm = {
  name: "",
  businessName: "",
  businessType: "",
  categoryId: "",
  businessAddress: "",
  phone: "",
  whatsapp: "",
  description: "",
  photoPath: "",
  businessPhotoPath: "",
  status: "ACTIVE",
  isFeatured: false,
  showPhone: false,
  showWhatsapp: false,
  showAddress: true,
};

export function MembersView({ autoOpenCreate = false }: { autoOpenCreate?: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // ── Filters ──────────────────────────────────────────────────────────────
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [status, setStatus] = useState("all");
  const [featured, setFeatured] = useState("all");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const queryKey = useMemo(
    () => ["admin-members", { search, categoryId, status, featured, page }],
    [search, categoryId, status, featured, page],
  );

  const { data, isLoading, isError } = useQuery<{ members: AdminMember[]; total: number; page: number; totalPages: number }>({
    queryKey,
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set("page", String(page));
      if (search) params.set("q", search);
      if (categoryId !== "all") params.set("categoryId", categoryId);
      if (status !== "all") params.set("status", status);
      if (featured !== "all") params.set("featured", featured);
      const res = await fetch(`/api/admin/members?${params.toString()}`);
      if (!res.ok) throw new Error("সদস্যের তালিকা আনা যায়নি");
      return (await res.json()) as { members: AdminMember[]; total: number; page: number; totalPages: number };
    },
  });

  const { data: categoriesData } = useQuery<{ categories: AdminMemberCategory[] }>({
    queryKey: ["admin-member-categories"],
    queryFn: async () => {
      const res = await fetch("/api/admin/member-categories");
      if (!res.ok) throw new Error("ক্যাটাগরি আনা যায়নি");
      return (await res.json()) as { categories: AdminMemberCategory[] };
    },
  });
  const categories = categoriesData?.categories ?? [];

  // ── Mutations ────────────────────────────────────────────────────────────
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-members"] });
    queryClient.invalidateQueries({ queryKey: ["admin-member-categories"] });
    queryClient.invalidateQueries({ queryKey: ["member-categories"] });
  };

  const saveMutation = useMutation({
    mutationFn: async ({ payload, id }: { payload: Record<string, unknown>; id?: number }) => {
      const res = await fetch(id ? `/api/admin/members/${id}` : "/api/admin/members", {
        method: id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; member?: { memberCode: string } };
      if (!res.ok) throw new Error(json.error ?? "সংরক্ষণ করা যায়নি।");
      return json;
    },
    onSuccess: (json, variables) => {
      setDialogOpen(false);
      invalidate();
      toast({
        title: variables.id ? "সদস্যের তথ্য সংরক্ষিত হয়েছে" : `সদস্য যোগ হয়েছে — ${json.member?.memberCode ?? ""}`,
        description: variables.id ? "পরিবর্তনগুলো সাইটে সঙ্গে সঙ্গে প্রতিফলিত হবে।" : "সদস্য কোড স্বয়ংক্রিয়ভাবে তৈরি হয়েছে।",
      });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const quickMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: Record<string, unknown> }) => {
      const res = await fetch(`/api/admin/members/${id}`, {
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

  // ── Dialog state ─────────────────────────────────────────────────────────
  const [dialogOpen, setDialogOpen] = useState(autoOpenCreate);
  const [editing, setEditing] = useState<AdminMember | null>(null);
  const [form, setForm] = useState<MemberForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingBusinessPhoto, setUploadingBusinessPhoto] = useState(false);
  const [deactivating, setDeactivating] = useState<AdminMember | null>(null);
  const [activating, setActivating] = useState<AdminMember | null>(null);

  useEffect(() => {
    if (autoOpenCreate) setDialogOpen(true);
  }, [autoOpenCreate]);

  async function uploadPhoto(file: File, target: "photoPath" | "businessPhotoPath") {
    if (target === "photoPath") setUploadingPhoto(true);
    else setUploadingBusinessPhoto(true);
    try {
      const formBody = new FormData();
      formBody.append("file", file);
      formBody.append("folder", "members");
      const res = await fetch("/api/admin/upload", { method: "POST", body: formBody });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !json.url) throw new Error(json.error ?? "আপলোড করা যায়নি।");
      setForm((prev) => ({ ...prev, [target]: json.url as string }));
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    } finally {
      if (target === "photoPath") setUploadingPhoto(false);
      else setUploadingBusinessPhoto(false);
    }
  }

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(member: AdminMember) {
    setEditing(member);
    setForm({
      name: member.name,
      businessName: member.businessName ?? "",
      businessType: member.businessType ?? "",
      categoryId: String(member.categoryId),
      businessAddress: member.businessAddress ?? "",
      phone: member.phone ?? "",
      whatsapp: member.whatsapp ?? "",
      description: member.description ?? "",
      photoPath: member.photoPath ?? "",
      businessPhotoPath: member.businessPhotoPath ?? "",
      status: member.status,
      isFeatured: member.isFeatured,
      showPhone: member.showPhone,
      showWhatsapp: member.showWhatsapp,
      showAddress: member.showAddress,
    });
    setFormError(null);
    setDialogOpen(true);
  }

  function submit() {
    const payload = {
      ...form,
      categoryId: form.categoryId ? Number(form.categoryId) : "",
    };
    const parsed = memberCreateSchema.safeParse(payload);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "মান সঠিক নয়।");
      return;
    }
    setFormError(null);
    saveMutation.mutate({ payload: parsed.data as Record<string, unknown>, id: editing?.id });
  }

  const members = data?.members ?? [];
  const totalPages = data?.totalPages ?? 1;

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden /> সদস্যের তালিকা লোড হচ্ছে…
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>সদস্যের তালিকা আনা যায়নি — পৃষ্ঠাটি রিফ্রেশ করে আবার চেষ্টা করুন।</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">সকল সদস্য</h1>
        <p className="text-sm text-muted-foreground">
          সমিতির নিবন্ধিত সদস্যদের তথ্য এখানে ব্যবস্থাপনা করুন — সাইটের সদস্য তালিকা ও হোমপেজের উল্লেখযোগ্য সদস্য অংশ এখান থেকেই চলে।
        </p>
      </header>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="নাম, প্রতিষ্ঠান অথবা কোড দিয়ে খুঁজুন…"
            className="bg-white pl-9"
            aria-label="সদস্য খুঁজুন"
          />
        </div>
        <div className="grid grid-cols-3 gap-2 sm:w-auto">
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
            <SelectTrigger className="w-full bg-white sm:w-32" aria-label="অবস্থা ফিল্টার">
              <SelectValue placeholder="অবস্থা" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">সব অবস্থা</SelectItem>
              <SelectItem value="ACTIVE">সক্রিয়</SelectItem>
              <SelectItem value="INACTIVE">নিষ্ক্রিয়</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={featured}
            onValueChange={(v) => {
              setFeatured(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-full bg-white sm:w-36" aria-label="উল্লেখযোগ্য ফিল্টার">
              <SelectValue placeholder="উল্লেখযোগ্য" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">সব সদস্য</SelectItem>
              <SelectItem value="true">উল্লেখযোগ্য</SelectItem>
              <SelectItem value="false">সাধারণ</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button onClick={openCreate} className="bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus className="size-4" aria-hidden /> নতুন সদস্য
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        মোট {toBn(data.total)} জন সদস্য
        {search || categoryId !== "all" || status !== "all" || featured !== "all" ? " (ফিল্টার করা)" : ""}
      </p>

      {/* Table */}
      {members.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          কোনো সদস্য পাওয়া যায়নি।
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3 font-semibold">কোড</th>
                  <th className="px-4 py-3 font-semibold">সদস্য</th>
                  <th className="px-4 py-3 font-semibold">প্রতিষ্ঠান</th>
                  <th className="px-4 py-3 font-semibold">ক্যাটাগরি</th>
                  <th className="px-4 py-3 font-semibold">অবস্থা</th>
                  <th className="px-4 py-3 text-right font-semibold">কাজ</th>
                </tr>
              </thead>
              <tbody>
                {members.map((member) => (
                  <tr key={member.id} className={cn("border-b border-border/60 last:border-0", member.status === "INACTIVE" && "opacity-60")}>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">{member.memberCode}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="relative size-9 shrink-0 overflow-hidden rounded-full border border-border bg-muted">
                          <Image
                            src={member.photoPath || FALLBACK_PHOTO}
                            alt={member.name}
                            fill
                            sizes="36px"
                            className="object-cover"
                            unoptimized={(member.photoPath ?? "").startsWith("/uploads/")}
                          />
                        </span>
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 truncate font-medium text-foreground">
                            {member.name}
                            {member.isFeatured && <Star className="size-3.5 fill-gold text-gold" aria-label="উল্লেখযোগ্য সদস্য" />}
                          </p>
                          {member.committeeLinkCount > 0 && (
                            <p className="text-xs text-muted-foreground">কমিটিতে: {toBn(member.committeeLinkCount)} পদ</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="max-w-[180px] truncate px-4 py-3 text-muted-foreground">{member.businessName || "—"}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">{member.categoryNameBn}</span>
                    </td>
                    <td className="px-4 py-3">
                      {member.status === "ACTIVE" ? (
                        <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">সক্রিয়</span>
                      ) : (
                        <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">নিষ্ক্রিয়</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className={cn("size-8", member.isFeatured && "text-gold")}
                          onClick={() => quickMutation.mutate({ id: member.id, payload: { isFeatured: !member.isFeatured } })}
                          disabled={quickMutation.isPending}
                          aria-label={member.isFeatured ? `${member.name} — উল্লেখযোগ্য থেকে সরান` : `${member.name} — উল্লেখযোগ্য করুন`}
                        >
                          <Star className={cn("size-4", member.isFeatured && "fill-gold")} aria-hidden />
                        </Button>
                        {member.status === "ACTIVE" ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => setDeactivating(member)}
                            disabled={quickMutation.isPending}
                            aria-label={`${member.name} — নিষ্ক্রিয় করুন`}
                          >
                            <Power className="size-4" aria-hidden />
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 text-primary hover:bg-primary/10 hover:text-primary"
                            onClick={() => setActivating(member)}
                            disabled={quickMutation.isPending}
                            aria-label={`${member.name} — পুনরায় সক্রিয় করুন`}
                          >
                            <Power className="size-4" aria-hidden />
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEdit(member)}
                          aria-label={`${member.name} — সম্পাদনা`}
                        >
                          <Pencil className="size-3.5" aria-hidden /> সম্পাদনা
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/20 px-4 py-3">
            <p className="text-xs text-muted-foreground">
              পৃষ্ঠা {toBn(data.page)} / {toBn(totalPages)}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft className="size-4" aria-hidden /> আগের
              </Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                পরের <ChevronRight className="size-4" aria-hidden />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Create / edit dialog */}
      <MemberDialog
        open={dialogOpen}
        editing={editing}
        categories={categories}
        form={form}
        formError={formError}
        saving={saveMutation.isPending}
        uploadingPhoto={uploadingPhoto}
        uploadingBusinessPhoto={uploadingBusinessPhoto}
        onForm={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
        onUpload={(file, target) => uploadPhoto(file, target)}
        onSubmit={submit}
        onClose={() => setDialogOpen(false)}
      />

      {/* Deactivate confirm */}
      <AlertDialog open={!!deactivating} onOpenChange={(open) => !open && setDeactivating(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>সদস্যকে নিষ্ক্রিয় করবেন?</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{deactivating?.name}&quot; ({deactivating?.memberCode}) নিষ্ক্রিয় করলে সদস্যের তথ্য সাইটের পাবলিক তালিকা থেকে সরে যাবে, তবে রেকর্ডটি
              মুছে ফেলা হবে না — যখন চান পুনরায় সক্রিয় করতে পারবেন।
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>বাতিল</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={quickMutation.isPending}
              onClick={() => {
                if (deactivating) quickMutation.mutate({ id: deactivating.id, payload: { status: "INACTIVE" } });
                setDeactivating(null);
              }}
            >
              নিষ্ক্রিয় করুন
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Activate confirm */}
      <AlertDialog open={!!activating} onOpenChange={(open) => !open && setActivating(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>পুনরায় সক্রিয় করবেন?</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{activating?.name}&quot; ({activating?.memberCode}) আবার সক্রিয় হলে সদস্যের তথ্য পাবলিক তালিকায় ফিরে আসবে।
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>বাতিল</AlertDialogCancel>
            <AlertDialogAction
              className="bg-primary text-primary-foreground hover:bg-primary/90"
              disabled={quickMutation.isPending}
              onClick={() => {
                if (activating) quickMutation.mutate({ id: activating.id, payload: { status: "ACTIVE" } });
                setActivating(null);
              }}
            >
              সক্রিয় করুন
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function MemberDialog({
  open,
  editing,
  categories,
  form,
  formError,
  saving,
  uploadingPhoto,
  uploadingBusinessPhoto,
  onForm,
  onUpload,
  onSubmit,
  onClose,
}: {
  open: boolean;
  editing: AdminMember | null;
  categories: AdminMemberCategory[];
  form: MemberForm;
  formError: string | null;
  saving: boolean;
  uploadingPhoto: boolean;
  uploadingBusinessPhoto: boolean;
  onForm: (patch: Partial<MemberForm>) => void;
  onUpload: (file: File, target: "photoPath" | "businessPhotoPath") => void;
  onSubmit: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{editing ? `সদস্য সম্পাদনা — ${editing.memberCode}` : "নতুন সদস্য যোগ করুন"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="member-name">সদস্যের নাম *</Label>
              <Input
                id="member-name"
                value={form.name}
                onChange={(e) => onForm({ name: e.target.value })}
                placeholder="পূর্ণ নাম লিখুন"
                className="bg-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="member-category">ক্যাটাগরি *</Label>
              <Select value={form.categoryId} onValueChange={(v) => onForm({ categoryId: v })}>
                <SelectTrigger id="member-category" className="w-full bg-white" aria-label="ক্যাটাগরি নির্বাচন">
                  <SelectValue placeholder="ক্যাটাগরি নির্বাচন করুন" />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {categories.map((cat) => (
                    <SelectItem key={cat.id} value={String(cat.id)}>
                      {cat.nameBn}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="member-business-name">প্রতিষ্ঠানের নাম</Label>
              <Input
                id="member-business-name"
                value={form.businessName}
                onChange={(e) => onForm({ businessName: e.target.value })}
                placeholder="আড়ত / প্রতিষ্ঠানের নাম"
                className="bg-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="member-business-type">ব্যবসার ধরন</Label>
              <Input
                id="member-business-type"
                value={form.businessType}
                onChange={(e) => onForm({ businessType: e.target.value })}
                placeholder="যেমন: আম পাইকারি"
                className="bg-white"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="member-address">ব্যবসার ঠিকানা</Label>
            <Input
              id="member-address"
              value={form.businessAddress}
              onChange={(e) => onForm({ businessAddress: e.target.value })}
              placeholder="বাজার / এলাকা, জেলা"
              className="bg-white"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="member-phone">ফোন</Label>
              <Input
                id="member-phone"
                value={form.phone}
                onChange={(e) => onForm({ phone: e.target.value })}
                placeholder="01XXXXXXXXX"
                className="bg-white"
                inputMode="tel"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="member-whatsapp">হোয়াটসঅ্যাপ</Label>
              <Input
                id="member-whatsapp"
                value={form.whatsapp}
                onChange={(e) => onForm({ whatsapp: e.target.value })}
                placeholder="01XXXXXXXXX"
                className="bg-white"
                inputMode="tel"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="member-description">বিবরণ</Label>
            <Textarea
              id="member-description"
              value={form.description}
              onChange={(e) => onForm({ description: e.target.value })}
              placeholder="সদস্য ও তাঁর ব্যবসা সম্পর্কে সংক্ষিপ্ত বিবরণ"
              className="min-h-24 bg-white"
              maxLength={3000}
            />
            <p className="text-right text-xs text-muted-foreground">{toBn(form.description.length)} / {toBn(3000)} অক্ষর</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>সদস্যের ছবি</Label>
              <ImageField
                id="member-photo"
                value={form.photoPath}
                busy={uploadingPhoto}
                invalid={false}
                onPick={(file) => onUpload(file, "photoPath")}
                onClear={() => onForm({ photoPath: "" })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>প্রতিষ্ঠানের ছবি</Label>
              <ImageField
                id="member-business-photo"
                value={form.businessPhotoPath}
                busy={uploadingBusinessPhoto}
                invalid={false}
                onPick={(file) => onUpload(file, "businessPhotoPath")}
                onClear={() => onForm({ businessPhotoPath: "" })}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="member-status">অবস্থা</Label>
            <Select value={form.status} onValueChange={(v) => onForm({ status: v as "ACTIVE" | "INACTIVE" })}>
              <SelectTrigger id="member-status" className="w-full bg-white sm:w-56" aria-label="অবস্থা নির্বাচন">
                <SelectValue placeholder="অবস্থা নির্বাচন করুন" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ACTIVE">সক্রিয়</SelectItem>
                <SelectItem value="INACTIVE">নিষ্ক্রিয়</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label htmlFor="member-featured" className="text-foreground">
                  উল্লেখযোগ্য সদস্য
                </Label>
                <p className="mt-0.5 text-xs text-muted-foreground">হোমপেজের &quot;উল্লেখযোগ্য সদস্যবৃন্দ&quot; অংশে দেখা যাবে।</p>
              </div>
              <Switch id="member-featured" checked={form.isFeatured} onCheckedChange={(v) => onForm({ isFeatured: v })} />
            </div>
            <div className="h-px bg-border" role="presentation" />
            <p className="text-xs font-medium text-muted-foreground">পাবলিক প্রোফাইলে কী কী দেখানো হবে (S10 প্রোফাইল পাতার জন্য):</p>
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="member-show-phone" className="text-sm text-foreground">
                ফোন নম্বর দেখান
              </Label>
              <Switch id="member-show-phone" checked={form.showPhone} onCheckedChange={(v) => onForm({ showPhone: v })} />
            </div>
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="member-show-whatsapp" className="text-sm text-foreground">
                হোয়াটসঅ্যাপ দেখান
              </Label>
              <Switch id="member-show-whatsapp" checked={form.showWhatsapp} onCheckedChange={(v) => onForm({ showWhatsapp: v })} />
            </div>
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="member-show-address" className="text-sm text-foreground">
                ঠিকানা দেখান
              </Label>
              <Switch id="member-show-address" checked={form.showAddress} onCheckedChange={(v) => onForm({ showAddress: v })} />
            </div>
          </div>

          {!editing && (
            <p className="rounded-lg bg-gold/10 px-3 py-2 text-xs text-foreground">
              সদস্য কোড (FABSS-####) সংরক্ষণ করার সময় স্বয়ংক্রিয়ভাবে তৈরি হবে।
            </p>
          )}

          {formError && <p className="text-sm font-medium text-destructive">{formError}</p>}
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            বাতিল
          </Button>
          <Button type="button" className="bg-primary text-primary-foreground hover:bg-primary/90" disabled={saving} onClick={onSubmit}>
            {saving && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {editing ? "সংরক্ষণ করুন" : "যোগ করুন"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
