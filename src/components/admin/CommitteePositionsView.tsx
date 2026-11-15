"use client";

/**
 * /admin/committee/positions — §S8-a designation manager. An ordered,
 * drag-sortable list of the designations used across committees (সভাপতি →
 * কার্যনির্বাহী সদস্য). The order here drives how the public /committee page
 * groups its cards. Deleting a designation that still has members is blocked
 * server-side with a clear message.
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { GripVertical, ListTree, Loader2, Pencil, Plus, Trash2 } from "lucide-react";

type PositionRow = {
  id: number;
  titleBn: string;
  sortOrder: number;
  memberCount: number;
};

export function CommitteePositionsView() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery<{ positions: PositionRow[] }>({
    queryKey: ["admin-committee-positions"],
    queryFn: async () => {
      const res = await fetch("/api/admin/committee-positions");
      if (!res.ok) throw new Error("পদের তালিকা আনা যায়নি");
      return (await res.json()) as { positions: PositionRow[] };
    },
  });

  // Local override while a drag-reorder is in flight; otherwise render from
  // the server query directly (avoids setState-in-effect cascades).
  const [override, setOverride] = useState<PositionRow[] | null>(null);
  const ordered = override ?? data?.positions ?? [];

  const [newTitle, setNewTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<PositionRow | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [deleting, setDeleting] = useState<PositionRow | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin-committee-positions"] });

  const createMutation = useMutation({
    mutationFn: async (titleBn: string) => {
      const res = await fetch("/api/admin/committee-positions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ titleBn }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "যোগ করা যায়নি।");
    },
    onSuccess: () => {
      setNewTitle("");
      setOverride(null);
      invalidate();
      toast({ title: "পদ যোগ হয়েছে", description: "তালিকার শেষে যুক্ত হয়েছে — টেনে ক্রম বদলাতে পারেন।" });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, titleBn }: { id: number; titleBn: string }) => {
      const res = await fetch(`/api/admin/committee-positions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ titleBn }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "সংরক্ষণ করা যায়নি।");
    },
    onSuccess: () => {
      setEditing(null);
      setOverride(null);
      invalidate();
      toast({ title: "পদের নাম সংরক্ষিত হয়েছে" });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/admin/committee-positions/${id}`, { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "মুছে ফেলা যায়নি।");
    },
    onSuccess: () => {
      setDeleting(null);
      setOverride(null);
      invalidate();
      toast({ title: "পদটি মুছে ফেলা হয়েছে" });
    },
    onError: (e: Error) => {
      setDeleting(null);
      setOverride(null);
      toast({ title: e.message, variant: "destructive" });
    },
  });

  const reorderMutation = useMutation({
    mutationFn: async (order: number[]) => {
      const res = await fetch("/api/admin/committee-positions/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "ক্রম সংরক্ষণ করা যায়নি।");
    },
    onSuccess: () => toast({ title: "ক্রম সংরক্ষিত হয়েছে" }),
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
      ordered.findIndex((p) => p.id === active.id),
      ordered.findIndex((p) => p.id === over.id),
    );
    setOverride(next);
    reorderMutation.mutate(next.map((p) => p.id));
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden /> পদের তালিকা লোড হচ্ছে…
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>পদের তালিকা আনা যায়নি — পৃষ্ঠাটি রিফ্রেশ করে আবার চেষ্টা করুন।</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">পদের তালিকা</h1>
        <p className="text-sm text-muted-foreground">
          কমিটির পদগুলো (সভাপতি, সাধারণ সম্পাদক ইত্যাদি) এখানে ব্যবস্থাপনা করুন। এখানকার ক্রম অনুযায়ীই সাইটের কমিটি পাতায়
          সদস্যদের দলবদ্ধ ভাবে দেখানো হয়। কোনো পদে সদস্য থাকলে সেটি মুছতে দেওয়া হবে না।
        </p>
      </header>

      <form
        className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          const title = newTitle.trim();
          if (!title) return;
          createMutation.mutate(title);
        }}
      >
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="new-position">নতুন পদের নাম</Label>
          <Input
            id="new-position"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="যেমন: দপ্তর সম্পাদক"
            className="bg-white"
          />
        </div>
        <Button type="submit" disabled={creating || createMutation.isPending || !newTitle.trim()} className="bg-primary text-primary-foreground hover:bg-primary/90 sm:w-40">
          {createMutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Plus className="size-4" aria-hidden />}
          যোগ করুন
        </Button>
      </form>

      {ordered.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          এখনো কোনো পদ নেই।
        </p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={ordered.map((p) => p.id)} strategy={verticalListSortingStrategy}>
            <ul className="space-y-2">
              {ordered.map((position) => (
                <SortablePositionRow
                  key={position.id}
                  position={position}
                  reordering={reorderMutation.isPending}
                  onEdit={() => {
                    setEditing(position);
                    setEditTitle(position.titleBn);
                  }}
                  onDelete={() => setDeleting(position)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>পদের নাম সম্পাদনা</DialogTitle>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="edit-position">পদের নাম</Label>
            <Input
              id="edit-position"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="bg-white"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
              বাতিল
            </Button>
            <Button
              type="button"
              className="bg-primary text-primary-foreground hover:bg-primary/90"
              disabled={updateMutation.isPending || !editTitle.trim()}
              onClick={() => editing && updateMutation.mutate({ id: editing.id, titleBn: editTitle.trim() })}
            >
              {updateMutation.isPending && <Loader2 className="size-4 animate-spin" aria-hidden />} সংরক্ষণ করুন
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>পদটি মুছে ফেলবেন?</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{deleting?.titleBn}&quot; পদটি স্থায়ীভাবে মুছে যাবে। এই পদে সদস্য থাকলে মুছতে দেওয়া হবে না।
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

function SortablePositionRow({
  position,
  reordering,
  onEdit,
  onDelete,
}: {
  position: PositionRow;
  reordering: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: position.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-3 rounded-xl border border-border bg-card p-3 shadow-sm ${isDragging ? "z-10 shadow-lg ring-2 ring-gold/40" : ""}`}
    >
      <button
        type="button"
        className="touch-none rounded-md p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
        aria-label={`${position.titleBn} — টেনে ক্রম পরিবর্তন করুন`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" aria-hidden />
      </button>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden>
        <ListTree className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-foreground">{position.titleBn}</p>
        <p className="text-xs text-muted-foreground">
          {position.memberCount > 0 ? `${position.memberCount} জন সদস্য এই পদে আছেন` : "কোনো সদস্য নেই"}
        </p>
      </div>
      <div className="flex items-center gap-1">
        <Button type="button" variant="ghost" size="icon" className="size-8" onClick={onEdit} aria-label={`${position.titleBn} — নাম সম্পাদনা`}>
          <Pencil className="size-3.5" aria-hidden />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
          onClick={onDelete}
          aria-label={`${position.titleBn} — মুছে ফেলুন`}
          disabled={reordering}
        >
          <Trash2 className="size-3.5" aria-hidden />
        </Button>
      </div>
    </li>
  );
}
