"use client";

/**
 * /admin/committee + /admin/committee/former — §S8-a committee management.
 * Drag-sortable list of committees with tenure dates, a current/former badge,
 * create + edit dialogs and the archive flow ("শেষ কমিটি হিসেবে সংরক্ষণ" —
 * committees are never deleted). Each committee expands into the member
 * management panel (CommitteeMembersPanel).
 */
import { useState } from "react";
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
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
import { CommitteeMembersPanel } from "@/components/admin/CommitteeMembersPanel";
import { useToast } from "@/hooks/use-toast";
import { formatBnDate } from "@/lib/bangla";
import { cn } from "@/lib/utils";
import { committeeCreateSchema } from "@/lib/validation";
import { Archive, ChevronDown, GripVertical, History, Loader2, Network, Pencil, Plus } from "lucide-react";

type CommitteeRow = {
  id: number;
  nameBn: string;
  tenureStart: string | null;
  tenureEnd: string | null;
  isCurrent: boolean;
  sortOrder: number;
  memberCount: number;
};

type CommitteeForm = {
  nameBn: string;
  tenureStart: string;
  tenureEnd: string;
  isCurrent: boolean;
};

const EMPTY_FORM: CommitteeForm = { nameBn: "", tenureStart: "", tenureEnd: "", isCurrent: false };

function tenureLabel(start: string | null, end: string | null): string {
  if (!start && !end) return "মেয়াদ নির্ধারিত নয়";
  const from = start ? formatBnDate(start) : "—";
  const to = end ? formatBnDate(end) : "চলমান";
  return `${from} – ${to}`;
}

export function CommitteeView({ scope }: { scope: "current" | "former" }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery<{ committees: CommitteeRow[] }>({
    queryKey: ["admin-committees"],
    queryFn: async () => {
      const res = await fetch("/api/admin/committees");
      if (!res.ok) throw new Error("কমিটির তালিকা আনা যায়নি");
      return (await res.json()) as { committees: CommitteeRow[] };
    },
  });

  // Local override while a drag-reorder is in flight; otherwise render from
  // the server query directly (avoids setState-in-effect cascades).
  const [override, setOverride] = useState<CommitteeRow[] | null>(null);
  const ordered = override ?? data?.committees ?? [];

  const scoped = ordered.filter((c) => (scope === "current" ? c.isCurrent : !c.isCurrent));

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CommitteeRow | null>(null);
  const [form, setForm] = useState<CommitteeForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [archiving, setArchiving] = useState<CommitteeRow | null>(null);
  const [restoring, setRestoring] = useState<CommitteeRow | null>(null);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-committees"] });
    queryClient.invalidateQueries({ queryKey: ["admin-committee-members"] });
  };

  const saveMutation = useMutation({
    mutationFn: async ({ payload, id }: { payload: Record<string, unknown>; id?: number }) => {
      const res = await fetch(id ? `/api/admin/committees/${id}` : "/api/admin/committees", {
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
      toast({
        title: variables.id ? "কমিটির তথ্য সংরক্ষিত হয়েছে" : "কমিটি যোগ হয়েছে",
        description: "পাবলিক কমিটি পাতায় সঙ্গে সঙ্গে প্রতিফলিত হবে।",
      });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const archiveMutation = useMutation({
    mutationFn: async ({ id, isCurrent }: { id: number; isCurrent: boolean }) => {
      const res = await fetch(`/api/admin/committees/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isCurrent }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "পরিবর্তন করা যায়নি।");
    },
    onSuccess: (_data, variables) => {
      setArchiving(null);
      setRestoring(null);
      setOverride(null);
      invalidate();
      toast({
        title: variables.isCurrent ? "কমিটিটি আবার বর্তমান কমিটি হিসেবে চিহ্নিত হয়েছে" : "কমিটিটি পূর্ববর্তী তালিকায় সংরক্ষিত হয়েছে",
        description: "কমিটি কখনো মুছে ফেলা হয় না — ইতিহাস সংরক্ষিত থাকে।",
      });
    },
    onError: (e: Error) => {
      setArchiving(null);
      setRestoring(null);
      toast({ title: e.message, variant: "destructive" });
    },
  });

  const reorderMutation = useMutation({
    mutationFn: async (order: number[]) => {
      const res = await fetch("/api/admin/committees/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "ক্রম সংরক্ষণ করা যায়নি।");
    },
    onSuccess: invalidate,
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
    const nextScoped = arrayMove(
      scoped,
      scoped.findIndex((c) => c.id === active.id),
      scoped.findIndex((c) => c.id === over.id),
    );
    // Persist the full list order: keep un-scoped committees in place.
    const scopedIds = new Set(scoped.map((c) => c.id));
    const next = ordered.map((c) => (scopedIds.has(c.id) ? (nextScoped.shift() ?? c) : c));
    setOverride(next);
    reorderMutation.mutate(next.map((c) => c.id));
  }

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(committee: CommitteeRow) {
    setEditing(committee);
    setForm({
      nameBn: committee.nameBn,
      tenureStart: committee.tenureStart ? committee.tenureStart.slice(0, 10) : "",
      tenureEnd: committee.tenureEnd ? committee.tenureEnd.slice(0, 10) : "",
      isCurrent: committee.isCurrent,
    });
    setFormError(null);
    setDialogOpen(true);
  }

  function submit() {
    const payload = {
      nameBn: form.nameBn,
      tenureStart: form.tenureStart,
      tenureEnd: form.tenureEnd,
      isCurrent: form.isCurrent,
    };
    const parsed = committeeCreateSchema.safeParse(payload);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "মান সঠিক নয়।");
      return;
    }
    setFormError(null);
    saveMutation.mutate({ payload: parsed.data as Record<string, unknown>, id: editing?.id });
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden /> কমিটির তালিকা লোড হচ্ছে…
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>কমিটির তালিকা আনা যায়নি — পৃষ্ঠাটি রিফ্রেশ করে আবার চেষ্টা করুন।</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">
          {scope === "current" ? "বর্তমান কমিটি" : "পূর্ববর্তী কমিটি"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {scope === "current"
            ? "সাইটের কমিটি পাতায় যে কমিটিটি প্রধানভাবে দেখানো হয় সেটি এখানে ব্যবস্থাপনা করুন। একসাথে একটির বেশি বর্তমান কমিটি থাকতে পারে না।"
            : "শেষ কমিটি হিসেবে সংরক্ষিত পূর্ববর্তী কমিটিগুলোর তালিকা। কমিটি কখনো মুছে ফেলা হয় না — ইতিহাস সংরক্ষিত থাকে।"}
        </p>
      </header>

      {scope === "former" && (
        <Alert className="border-gold/40 bg-gold/10">
          <Archive className="size-4 text-gold" aria-hidden />
          <AlertDescription className="text-foreground">
            সংরক্ষণ-নীতি: কোনো কমিটি মুছে ফেলা হয় না। মেয়াদ শেষে &quot;শেষ কমিটি হিসেবে সংরক্ষণ&quot; চাপলে কমিটিটি এই তালিকায় চলে আসে এবং
            সাইটের ইতিহাস-আর্কাইভে দেখা যায়।
          </AlertDescription>
        </Alert>
      )}

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {scope === "current" ? "বর্তমান" : "পূর্ববর্তী"} কমিটি: {scoped.length}টি
        </p>
        <Button onClick={openCreate} className="bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus className="size-4" aria-hidden /> নতুন কমিটি
        </Button>
      </div>

      {scoped.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          {scope === "current" ? "এখনো কোনো বর্তমান কমিটি নেই।" : "এখনো কোনো সংরক্ষিত পূর্ববর্তী কমিটি নেই।"}
        </p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={scoped.map((c) => c.id)} strategy={verticalListSortingStrategy}>
            <ul className="space-y-3">
              {scoped.map((committee) => (
                <SortableCommitteeCard
                  key={committee.id}
                  committee={committee}
                  expanded={expandedId === committee.id}
                  onToggleExpand={() => setExpandedId((prev) => (prev === committee.id ? null : committee.id))}
                  onEdit={() => openEdit(committee)}
                  onArchive={() => setArchiving(committee)}
                  onRestore={() => setRestoring(committee)}
                  busy={archiveMutation.isPending}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}

      <CommitteeDialog
        open={dialogOpen}
        editing={!!editing}
        form={form}
        formError={formError}
        saving={saveMutation.isPending}
        onForm={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
        onSubmit={submit}
        onClose={() => setDialogOpen(false)}
      />

      <AlertDialog open={!!archiving} onOpenChange={(open) => !open && setArchiving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>শেষ কমিটি হিসেবে সংরক্ষণ?</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{archiving?.nameBn}&quot; পূর্ববর্তী তালিকায় চলে যাবে এবং পাবলিক পাতার ইতিহাস-আর্কাইভে দেখা যাবে। কমিটিটি মুছে ফেলা হবে না।
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>বাতিল</AlertDialogCancel>
            <AlertDialogAction
              className="bg-primary text-primary-foreground hover:bg-primary/90"
              disabled={archiveMutation.isPending}
              onClick={() => archiving && archiveMutation.mutate({ id: archiving.id, isCurrent: false })}
            >
              {archiveMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />} সংরক্ষণ করুন
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!restoring} onOpenChange={(open) => !open && setRestoring(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>পুনরায় বর্তমান কমিটি করবেন?</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{restoring?.nameBn}&quot; আবার বর্তমান কমিটি হিসেবে চিহ্নিত হবে; বর্তমানে চিহ্নিত অন্য কমিটি থাকলে সেটি স্বয়ংক্রিয়ভাবে পূর্ববর্তী
              তালিকায় সংরক্ষিত হবে।
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>বাতিল</AlertDialogCancel>
            <AlertDialogAction
              className="bg-primary text-primary-foreground hover:bg-primary/90"
              disabled={archiveMutation.isPending}
              onClick={() => restoring && archiveMutation.mutate({ id: restoring.id, isCurrent: true })}
            >
              {archiveMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />} নিশ্চিত করুন
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function SortableCommitteeCard({
  committee,
  expanded,
  onToggleExpand,
  onEdit,
  onArchive,
  onRestore,
  busy,
}: {
  committee: CommitteeRow;
  expanded: boolean;
  onToggleExpand: () => void;
  onEdit: () => void;
  onArchive: () => void;
  onRestore: () => void;
  busy: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: committee.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("rounded-xl border border-border bg-card shadow-sm", isDragging && "z-10 shadow-lg ring-2 ring-gold/40")}
    >
      <Collapsible open={expanded} onOpenChange={onToggleExpand}>
        <div className="flex flex-wrap items-center gap-3 p-4">
          <button
            type="button"
            className="touch-none rounded-md p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
            aria-label={`${committee.nameBn} — টেনে ক্রম পরিবর্তন করুন`}
            {...attributes}
            {...listeners}
          >
            <GripVertical className="size-4" aria-hidden />
          </button>
          <span
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-lg",
              committee.isCurrent ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
            )}
            aria-hidden
          >
            {committee.isCurrent ? <Network className="size-5" /> : <History className="size-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate font-heading text-base font-bold text-foreground">{committee.nameBn}</h2>
              {committee.isCurrent ? (
                <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-[11px] font-semibold text-gold">বর্তমান কমিটি</span>
              ) : (
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">পূর্ববর্তী</span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {tenureLabel(committee.tenureStart, committee.tenureEnd)} · {committee.memberCount} জন সদস্য
            </p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
            {committee.isCurrent ? (
              <Button type="button" variant="outline" size="sm" onClick={onArchive} disabled={busy}>
                <Archive className="size-3.5" aria-hidden /> শেষ কমিটি হিসেবে সংরক্ষণ
              </Button>
            ) : (
              <Button type="button" variant="outline" size="sm" onClick={onRestore} disabled={busy}>
                <Network className="size-3.5" aria-hidden /> পুনরায় বর্তমান করুন
              </Button>
            )}
            <Button type="button" variant="ghost" size="icon" className="size-8" onClick={onEdit} aria-label={`${committee.nameBn} — সম্পাদনা`}>
              <Pencil className="size-3.5" aria-hidden />
            </Button>
            <CollapsibleTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-expanded={expanded}
                className="border-primary/40 text-primary hover:bg-primary hover:text-primary-foreground"
              >
                সদস্য ব্যবস্থাপনা
                <ChevronDown className={cn("size-3.5 transition-transform", expanded && "rotate-180")} aria-hidden />
              </Button>
            </CollapsibleTrigger>
          </div>
        </div>
        <CollapsibleContent>
          <div className="border-t border-border bg-muted/20 p-4">
            <CommitteeMembersPanel committeeId={committee.id} />
          </div>
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}

function CommitteeDialog({
  open,
  editing,
  form,
  formError,
  saving,
  onForm,
  onSubmit,
  onClose,
}: {
  open: boolean;
  editing: boolean;
  form: CommitteeForm;
  formError: string | null;
  saving: boolean;
  onForm: (patch: Partial<CommitteeForm>) => void;
  onSubmit: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "কমিটির তথ্য সম্পাদনা" : "নতুন কমিটি যোগ করুন"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="committee-name">কমিটির নাম</Label>
            <Input
              id="committee-name"
              value={form.nameBn}
              onChange={(e) => onForm({ nameBn: e.target.value })}
              placeholder="যেমন: কার্যনির্বাহী কমিটি (২০২৫–২০২৭)"
              className="bg-white"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="committee-start">মেয়াদ শুরু (ঐচ্ছিক)</Label>
              <Input
                id="committee-start"
                type="date"
                value={form.tenureStart}
                onChange={(e) => onForm({ tenureStart: e.target.value })}
                className="bg-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="committee-end">মেয়াদ শেষ (ঐচ্ছিক)</Label>
              <Input
                id="committee-end"
                type="date"
                value={form.tenureEnd}
                onChange={(e) => onForm({ tenureEnd: e.target.value })}
                className="bg-white"
              />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3">
            <div>
              <Label htmlFor="committee-current" className="text-foreground">
                বর্তমান কমিটি হিসেবে চিহ্নিত করুন
              </Label>
              <p className="mt-0.5 text-xs text-muted-foreground">একসাথে একটির বেশি বর্তমান কমিটি থাকতে পারে না।</p>
            </div>
            <Switch id="committee-current" checked={form.isCurrent} onCheckedChange={(v) => onForm({ isCurrent: v })} />
          </div>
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
