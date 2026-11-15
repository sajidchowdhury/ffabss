"use client";

/**
 * NoticeCategoriesView — §S11-a notice categories manager. Drag-ordered list
 * with notice counts, create + rename dialogs and delete (allowed only while
 * the category holds no notices — same Restrict semantics as the database).
 * Mirrors the MemberCategoriesView interaction model.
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { noticeCategoryCreateSchema } from "@/lib/validation";
import { toBn } from "@/lib/bangla";
import { GripVertical, Loader2, Megaphone, Pencil, Plus, Tags, Trash2 } from "lucide-react";

type CategoryRow = {
  id: number;
  nameBn: string;
  sortOrder: number;
  noticeCount: number;
};

export function NoticeCategoriesView() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery<{ categories: CategoryRow[] }>({
    queryKey: ["admin-notice-categories"],
    queryFn: async () => {
      const res = await fetch("/api/admin/notice-categories");
      if (!res.ok) throw new Error("ক্যাটাগরির তালিকা আনা যায়নি");
      return (await res.json()) as { categories: CategoryRow[] };
    },
  });

  const [override, setOverride] = useState<CategoryRow[] | null>(null);
  const ordered = override ?? data?.categories ?? [];

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-notice-categories"] });
    queryClient.invalidateQueries({ queryKey: ["admin-notices"] });
    queryClient.invalidateQueries({ queryKey: ["notice-categories"] });
  };

  const saveMutation = useMutation({
    mutationFn: async ({ nameBn, id }: { nameBn: string; id?: number }) => {
      const res = await fetch(id ? `/api/admin/notice-categories/${id}` : "/api/admin/notice-categories", {
        method: id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nameBn }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "সংরক্ষণ করা যায়নি।");
    },
    onSuccess: (_data, variables) => {
      setDialogOpen(false);
      setOverride(null);
      invalidate();
      toast({
        title: variables.id ? "ক্যাটাগরির নাম সংরক্ষিত হয়েছে" : "ক্যাটাগরি যোগ হয়েছে",
        description: "নোটিশ ফর্ম ও পাবলিক বোর্ডের ফিল্টারে সঙ্গে সঙ্গে দেখা যাবে।",
      });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/admin/notice-categories/${id}`, { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "মুছে ফেলা যায়নি।");
    },
    onSuccess: () => {
      setDeleting(null);
      invalidate();
      toast({ title: "ক্যাটাগরি মুছে ফেলা হয়েছে" });
    },
    onError: (e: Error) => {
      setDeleting(null);
      toast({ title: e.message, variant: "destructive" });
    },
  });

  const reorderMutation = useMutation({
    mutationFn: async (order: number[]) => {
      const res = await fetch("/api/admin/notice-categories/reorder", {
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
    const next = arrayMove(
      ordered,
      ordered.findIndex((c) => c.id === active.id),
      ordered.findIndex((c) => c.id === over.id),
    );
    setOverride(next);
    reorderMutation.mutate(next.map((c) => c.id));
  }

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [name, setName] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<CategoryRow | null>(null);

  function openCreate() {
    setEditing(null);
    setName("");
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(category: CategoryRow) {
    setEditing(category);
    setName(category.nameBn);
    setFormError(null);
    setDialogOpen(true);
  }

  function submit() {
    const parsed = noticeCategoryCreateSchema.safeParse({ nameBn: name });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "মান সঠিক নয়।");
      return;
    }
    setFormError(null);
    saveMutation.mutate({ nameBn: parsed.data.nameBn, id: editing?.id });
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden /> ক্যাটাগরির তালিকা লোড হচ্ছে…
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>ক্যাটাগরির তালিকা আনা যায়নি — পৃষ্ঠাটি রিফ্রেশ করে আবার চেষ্টা করুন।</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">নোটিশ ক্যাটাগরি</h1>
        <p className="text-sm text-muted-foreground">
          নোটিশের ধরন অনুযায়ী ক্যাটাগরি এখানে ব্যবস্থাপনা করুন — টেনে ক্রম পরিবর্তন করা যায়। নোটিশ থাকা ক্যাটাগরি মুছে ফেলা যাবে না।
        </p>
      </header>

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">মোট ক্যাটাগরি: {toBn(ordered.length)}টি</p>
        <Button onClick={openCreate} className="bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus className="size-4" aria-hidden /> নতুন ক্যাটাগরি
        </Button>
      </div>

      {ordered.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          এখনো কোনো ক্যাটাগরি নেই।
        </p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={ordered.map((c) => c.id)} strategy={verticalListSortingStrategy}>
            <ul className="space-y-3">
              {ordered.map((category, index) => (
                <SortableCategoryCard
                  key={category.id}
                  category={category}
                  index={index}
                  onEdit={() => openEdit(category)}
                  onDelete={() => setDeleting(category)}
                  busy={deleteMutation.isPending}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}

      <Dialog open={dialogOpen} onOpenChange={(o) => !o && setDialogOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "ক্যাটাগরির নাম সম্পাদনা" : "নতুন ক্যাটাগরি যোগ করুন"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="notice-category-name">ক্যাটাগরির নাম</Label>
              <Input
                id="notice-category-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="যেমন: সভা ও সমাবেশ"
                className="bg-white"
              />
            </div>
            {formError && <p className="text-sm font-medium text-destructive">{formError}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setDialogOpen(false)}>
              বাতিল
            </Button>
            <Button
              type="button"
              className="bg-primary text-primary-foreground hover:bg-primary/90"
              disabled={saveMutation.isPending}
              onClick={submit}
            >
              {saveMutation.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {editing ? "সংরক্ষণ করুন" : "যোগ করুন"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>ক্যাটাগরি মুছে ফেলবেন?</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{deleting?.nameBn}&quot; ক্যাটাগরিটি মুছে ফেলা হবে। শুধু খালি ক্যাটাগরি (কোনো নোটিশ নেই) মুছে ফেলা যায়।
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>বাতিল</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteMutation.isPending}
              onClick={() => deleting && deleteMutation.mutate(deleting.id)}
            >
              {deleteMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />} মুছে ফেলুন
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function SortableCategoryCard({
  category,
  index,
  onEdit,
  onDelete,
  busy,
}: {
  category: CategoryRow;
  index: number;
  onEdit: () => void;
  onDelete: () => void;
  busy: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: category.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("flex items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-sm", isDragging && "z-10 shadow-lg ring-2 ring-gold/40")}
    >
      <button
        type="button"
        className="touch-none rounded-md p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
        aria-label={`${category.nameBn} — টেনে ক্রম পরিবর্তন করুন`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" aria-hidden />
      </button>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden>
        <Megaphone className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="truncate font-heading text-base font-bold text-foreground">{category.nameBn}</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{toBn(category.noticeCount)}টি নোটিশ · ক্রম: {toBn(index + 1)}</p>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="mr-1 hidden text-muted-foreground sm:block" aria-hidden>
          <Tags className="size-3.5" />
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={onDelete}
          disabled={busy || category.noticeCount > 0}
          aria-label={category.noticeCount > 0 ? `${category.nameBn} — নোটিশ থাকায় মুছে ফেলা যাবে না` : `${category.nameBn} — মুছে ফেলুন`}
        >
          <Trash2 className="size-3.5" aria-hidden />
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onEdit} aria-label={`${category.nameBn} — সম্পাদনা`}>
          <Pencil className="size-3.5" aria-hidden /> সম্পাদনা
        </Button>
      </div>
    </li>
  );
}
