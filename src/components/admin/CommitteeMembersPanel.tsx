"use client";

/**
 * CommitteeMembersPanel — §S8-a per-committee member management. Lives inside
 * a collapsible section of the committee list. Features: photo upload, name,
 * position, business, bio, phone with a show-phone toggle, profile-visibility
 * toggle, drag ordering and an optional link to the S9 member record.
 */
import { useMemo, useState } from "react";
import Image from "next/image";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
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
import { committeeMemberCreateSchema } from "@/lib/validation";
import { EyeOff, GripVertical, Loader2, Pencil, Phone, Plus, Trash2 } from "lucide-react";

const FALLBACK_PHOTO = "/images/placeholder-avatar.png";

export type AdminCommitteeMember = {
  id: number;
  positionId: number;
  positionBn: string;
  positionOrder: number;
  name: string;
  photoPath: string | null;
  businessName: string | null;
  bio: string | null;
  phone: string | null;
  showPhone: boolean;
  showProfile: boolean;
  memberId: number | null;
  sortOrder: number;
};

export type AdminPosition = { id: number; titleBn: string; sortOrder: number; memberCount: number };

type MemberForm = {
  positionId: string;
  name: string;
  photoPath: string;
  businessName: string;
  bio: string;
  phone: string;
  showPhone: boolean;
  showProfile: boolean;
  memberId: string;
};

const EMPTY_FORM: MemberForm = {
  positionId: "",
  name: "",
  photoPath: "",
  businessName: "",
  bio: "",
  phone: "",
  showPhone: false,
  showProfile: true,
  memberId: "",
};

export function CommitteeMembersPanel({ committeeId }: { committeeId: number }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery<{ members: AdminCommitteeMember[] }>({
    queryKey: ["admin-committee-members", committeeId],
    queryFn: async () => {
      const res = await fetch(`/api/admin/committees/${committeeId}`);
      if (!res.ok) throw new Error("সদস্যের তথ্য আনা যায়নি");
      const json = (await res.json()) as { committee: { members: AdminCommitteeMember[] } };
      return { members: json.committee.members };
    },
  });

  const { data: positionsData } = useQuery<{ positions: AdminPosition[] }>({
    queryKey: ["admin-committee-positions"],
    queryFn: async () => {
      const res = await fetch("/api/admin/committee-positions");
      if (!res.ok) throw new Error("পদের তালিকা আনা যায়নি");
      return (await res.json()) as { positions: AdminPosition[] };
    },
  });

  // Local override while a drag-reorder is in flight; otherwise render from
  // the server query directly (avoids setState-in-effect cascades).
  const [override, setOverride] = useState<AdminCommitteeMember[] | null>(null);
  const ordered = override ?? data?.members ?? [];

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCommitteeMember | null>(null);
  const [form, setForm] = useState<MemberForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [deleting, setDeleting] = useState<AdminCommitteeMember | null>(null);

  const positions = positionsData?.positions ?? [];

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-committee-members", committeeId] });
    queryClient.invalidateQueries({ queryKey: ["admin-committees"] });
    queryClient.invalidateQueries({ queryKey: ["admin-committee-positions"] });
  };

  const saveMutation = useMutation({
    mutationFn: async ({ payload, id }: { payload: Record<string, unknown>; id?: number }) => {
      const res = await fetch(id ? `/api/admin/committee-members/${id}` : `/api/admin/committees/${committeeId}/members`, {
        method: id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "সংরক্ষণ করা যায়নি।");
    },
    onSuccess: (_data, variables) => {
      setDialogOpen(false);
      setOverride(null);
      invalidate();
      toast({ title: variables.id ? "সদস্যের তথ্য সংরক্ষিত হয়েছে" : "সদস্য যোগ হয়েছে" });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, field, value }: { id: number; field: "showPhone" | "showProfile"; value: boolean }) => {
      const res = await fetch(`/api/admin/committee-members/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: value }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "পরিবর্তন করা যায়নি।");
    },
    onSuccess: () => {
      setOverride(null);
      invalidate();
    },
    onError: (e: Error) => {
      setOverride(null);
      invalidate();
      toast({ title: e.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/admin/committee-members/${id}`, { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "সরানো যায়নি।");
    },
    onSuccess: () => {
      setDeleting(null);
      setOverride(null);
      invalidate();
      toast({ title: "সদস্যকে সরিয়ে ফেলা হয়েছে" });
    },
    onError: (e: Error) => {
      setDeleting(null);
      toast({ title: e.message, variant: "destructive" });
    },
  });

  const reorderMutation = useMutation({
    mutationFn: async (order: number[]) => {
      const res = await fetch("/api/admin/committee-members/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ committeeId, order }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "ক্রম সংরক্ষণ করা যায়নি।");
    },
    onSuccess: () => {
      setOverride(null);
      invalidate();
    },
    onError: (e: Error) => {
      setOverride(null);
      invalidate();
      toast({ title: e.message, variant: "destructive" });
    },
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const next = arrayMove(
      ordered,
      ordered.findIndex((m) => m.id === active.id),
      ordered.findIndex((m) => m.id === over.id),
    );
    setOverride(next);
    reorderMutation.mutate(next.map((m) => m.id));
  }

  function openAdd() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(member: AdminCommitteeMember) {
    setEditing(member);
    setForm({
      positionId: String(member.positionId),
      name: member.name,
      photoPath: member.photoPath ?? "",
      businessName: member.businessName ?? "",
      bio: member.bio ?? "",
      phone: member.phone ?? "",
      showPhone: member.showPhone,
      showProfile: member.showProfile,
      memberId: member.memberId ? String(member.memberId) : "",
    });
    setFormError(null);
    setDialogOpen(true);
  }

  async function uploadPhoto(file: File) {
    setUploadingPhoto(true);
    try {
      const formBody = new FormData();
      formBody.append("file", file);
      formBody.append("folder", "media");
      const res = await fetch("/api/admin/upload", { method: "POST", body: formBody });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !json.url) throw new Error(json.error ?? "আপলোড করা যায়নি।");
      setForm((prev) => ({ ...prev, photoPath: json.url as string }));
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    } finally {
      setUploadingPhoto(false);
    }
  }

  function submit() {
    const payload = {
      positionId: form.positionId ? Number(form.positionId) : "",
      name: form.name,
      photoPath: form.photoPath,
      businessName: form.businessName,
      bio: form.bio,
      phone: form.phone,
      showPhone: form.showPhone,
      showProfile: form.showProfile,
      memberId: form.memberId === "" ? "" : Number(form.memberId),
    };
    const parsed = committeeMemberCreateSchema.safeParse(payload);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "মান সঠিক নয়।");
      return;
    }
    setFormError(null);
    saveMutation.mutate({ payload: parsed.data as Record<string, unknown>, id: editing?.id });
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden /> সদস্যদের তালিকা লোড হচ্ছে…
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>সদস্যদের তালিকা আনা যায়নি — আবার চেষ্টা করুন।</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-foreground">
          সদস্যবৃন্দ <span className="text-muted-foreground">({ordered.length} জন)</span>
        </p>
        <Button type="button" size="sm" onClick={openAdd} className="bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus className="size-3.5" aria-hidden /> সদস্য যোগ করুন
        </Button>
      </div>

      {ordered.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          এই কমিটিতে এখনো কোনো সদস্য যোগ করা হয়নি।
        </p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={ordered.map((m) => m.id)} strategy={verticalListSortingStrategy}>
            <ul className="space-y-2">
              {ordered.map((member) => (
                <SortableMemberRow
                  key={member.id}
                  member={member}
                  onToggle={(field, value) => toggleMutation.mutate({ id: member.id, field, value })}
                  onEdit={() => openEdit(member)}
                  onDelete={() => setDeleting(member)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}

      <MemberDialog
        open={dialogOpen}
        editing={!!editing}
        form={form}
        positions={positions}
        formError={formError}
        uploadingPhoto={uploadingPhoto}
        saving={saveMutation.isPending}
        onForm={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
        onUploadPhoto={uploadPhoto}
        onSubmit={submit}
        onClose={() => setDialogOpen(false)}
      />

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>সদস্যকে সরাবেন?</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{deleting?.name}&quot; এই কমিটি থেকে সরে যাবেন। পরে চাইলে আবার যোগ করা যাবে।
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>বাতিল</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteMutation.isPending}
              onClick={() => deleting && deleteMutation.mutate(deleting.id)}
            >
              {deleteMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />} সরিয়ে ফেলুন
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function SortableMemberRow({
  member,
  onToggle,
  onEdit,
  onDelete,
}: {
  member: AdminCommitteeMember;
  onToggle: (field: "showPhone" | "showProfile", value: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: member.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "flex items-center gap-3 rounded-lg border border-border bg-background p-2.5",
        isDragging && "z-10 shadow-lg ring-2 ring-gold/40",
      )}
    >
      <button
        type="button"
        className="touch-none rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
        aria-label={`${member.name} — টেনে ক্রম পরিবর্তন করুন`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" aria-hidden />
      </button>
      <span className="relative size-10 shrink-0 overflow-hidden rounded-full border border-border bg-muted">
        <Image
          src={member.photoPath?.trim() || FALLBACK_PHOTO}
          alt={member.name}
          fill
          sizes="40px"
          className="object-cover"
          unoptimized={(member.photoPath ?? "").startsWith("/uploads/")}
        />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="truncate text-sm font-semibold text-foreground">{member.name}</p>
          <span className="rounded-full bg-gold/15 px-2 py-0.5 text-[11px] font-semibold text-gold">{member.positionBn}</span>
          {!member.showProfile && (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              <EyeOff className="size-3" aria-hidden /> লুকানো
            </span>
          )}
          {member.showPhone && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
              <Phone className="size-3" aria-hidden /> ফোন দৃশ্যমান
            </span>
          )}
        </div>
        {member.businessName && <p className="truncate text-xs text-muted-foreground">{member.businessName}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2">
        <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-muted-foreground">
          প্রোফাইল
          <Switch checked={member.showProfile} onCheckedChange={(v) => onToggle("showProfile", v)} aria-label={`${member.name} — প্রোফাইল প্রকাশ`} />
        </label>
        <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-muted-foreground">
          ফোন
          <Switch checked={member.showPhone} onCheckedChange={(v) => onToggle("showPhone", v)} aria-label={`${member.name} — ফোন প্রকাশ`} />
        </label>
        <Button type="button" variant="ghost" size="icon" className="size-8" onClick={onEdit} aria-label={`${member.name} — সম্পাদনা`}>
          <Pencil className="size-3.5" aria-hidden />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={onDelete}
          aria-label={`${member.name} — সরিয়ে ফেলুন`}
        >
          <Trash2 className="size-3.5" aria-hidden />
        </Button>
      </div>
    </li>
  );
}

function MemberDialog({
  open,
  editing,
  form,
  positions,
  formError,
  uploadingPhoto,
  saving,
  onForm,
  onUploadPhoto,
  onSubmit,
  onClose,
}: {
  open: boolean;
  editing: boolean;
  form: MemberForm;
  positions: AdminPosition[];
  formError: string | null;
  uploadingPhoto: boolean;
  saving: boolean;
  onForm: (patch: Partial<MemberForm>) => void;
  onUploadPhoto: (file: File) => void;
  onSubmit: () => void;
  onClose: () => void;
}) {
  const sortedPositions = useMemo(() => [...positions].sort((a, b) => a.sortOrder - b.sortOrder), [positions]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{editing ? "সদস্যের তথ্য সম্পাদনা" : "নতুন সদস্য যোগ করুন"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="member-position">পদ</Label>
            <Select value={form.positionId} onValueChange={(v) => onForm({ positionId: v })}>
              <SelectTrigger id="member-position" aria-invalid={!form.positionId}>
                <SelectValue placeholder="পদ নির্বাচন করুন" />
              </SelectTrigger>
              <SelectContent>
                {sortedPositions.map((position) => (
                  <SelectItem key={position.id} value={String(position.id)}>
                    {position.titleBn}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="member-name">নাম</Label>
            <Input id="member-name" value={form.name} onChange={(e) => onForm({ name: e.target.value })} className="bg-white" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="member-photo">ছবি (ঐচ্ছিক)</Label>
            <ImageField
              id="member-photo"
              value={form.photoPath}
              busy={uploadingPhoto}
              invalid={false}
              onPick={onUploadPhoto}
              onClear={() => onForm({ photoPath: "" })}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="member-business">প্রতিষ্ঠান / আড়তের নাম (ঐচ্ছিক)</Label>
            <Input
              id="member-business"
              value={form.businessName}
              onChange={(e) => onForm({ businessName: e.target.value })}
              className="bg-white"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="member-bio">সংক্ষিপ্ত পরিচিতি (ঐচ্ছিক)</Label>
            <Textarea
              id="member-bio"
              rows={4}
              value={form.bio}
              placeholder="সদস্যের সংক্ষিপ্ত পরিচিতি — পাবলিক পাতায় পড়ার উইন্ডোতে দেখা যাবে"
              onChange={(e) => onForm({ bio: e.target.value })}
              className="bg-white"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="member-phone">ফোন (ঐচ্ছিক)</Label>
              <Input
                id="member-phone"
                value={form.phone}
                onChange={(e) => onForm({ phone: e.target.value })}
                placeholder="01XXXXXXXXX"
                className="bg-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="member-member-id">সদস্য রেকর্ড আইডি (ঐচ্ছিক)</Label>
              <Input
                id="member-member-id"
                inputMode="numeric"
                value={form.memberId}
                onChange={(e) => onForm({ memberId: e.target.value.replace(/[^0-9]/g, "") })}
                placeholder="সদস্য তালিকার আইডি"
                className="bg-white"
              />
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex cursor-pointer items-center justify-between gap-2 text-sm font-medium text-foreground sm:justify-start">
              ফোন নম্বর প্রকাশ্যে দেখান
              <Switch checked={form.showPhone} onCheckedChange={(v) => onForm({ showPhone: v })} aria-label="ফোন প্রকাশ" />
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-2 text-sm font-medium text-foreground sm:justify-start">
              পাবলিক পাতায় প্রোফাইল দেখান
              <Switch checked={form.showProfile} onCheckedChange={(v) => onForm({ showProfile: v })} aria-label="প্রোফাইল প্রকাশ" />
            </label>
          </div>

          {formError && <p className="text-sm font-medium text-destructive">{formError}</p>}
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            বাতিল
          </Button>
          <Button
            type="button"
            className="bg-primary text-primary-foreground hover:bg-primary/90"
            disabled={saving}
            onClick={onSubmit}
          >
            {saving && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {editing ? "সংরক্ষণ করুন" : "যোগ করুন"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
