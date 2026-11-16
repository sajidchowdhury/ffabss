"use client";

/**
 * /admin/about — §S7 about-section editor. Six fixed sections (পরিচিতি,
 * ইতিহাস, লক্ষ্য ও উদ্দেশ্য, কার্যক্রম, গঠনতন্ত্র, ভবিষ্যৎ পরিকল্পনা) as
 * dnd-kit sortable cards (drag handle + keyboard-accessible move buttons).
 * Each card opens an editor with rich Bengali text (MDXEditor), a section
 * image, an optional PDF (গঠনতন্ত্র download) and an instant publish toggle.
 * Reorder and publish persist immediately; content saves run through the
 * server-side rich-text sanitizer before the public /about page revalidates.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  FileText,
  GripVertical,
  History,
  Info,
  Loader2,
  Save,
  ScrollText,
  Target,
  Trash2,
  TrendingUp,
  Upload,
  CalendarDays,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ImageField } from "@/components/admin/image-field";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { toBn } from "@/lib/bangla";
import { ABOUT_SECTION_KEYS, ABOUT_SECTION_LABELS_BN, type AboutSectionKey } from "@/lib/validation";

type AboutRow = {
  id: number;
  slug: string;
  titleBn: string;
  content: string;
  imagePath: string | null;
  pdfPath: string | null;
  sortOrder: number;
  isPublished: boolean;
  updatedAt: string;
};

type Draft = {
  titleBn: string;
  content: string;
  imagePath: string;
  pdfPath: string;
};

const ABOUT_ICONS: Record<AboutSectionKey, LucideIcon> = {
  introduction: Info,
  history: History,
  objectives: Target,
  activities: CalendarDays,
  constitution: ScrollText,
  future_plan: TrendingUp,
};

const CONTENT_MAX = 60000;

export function AboutView() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery<{ sections: AboutRow[] }>({
    queryKey: ["admin-about"],
    queryFn: async () => {
      const res = await fetch("/api/admin/about");
      if (!res.ok) throw new Error("সেকশনগুলো আনা যায়নি");
      return (await res.json()) as { sections: AboutRow[] };
    },
  });

  // Local order (drag + publish are optimistic); re-synced from the server
  // whenever the query refetches (after saves).
  const [ordered, setOrdered] = useState<AboutRow[]>([]);
  useEffect(() => {
    if (data?.sections) setOrdered(data.sections);
  }, [data]);

  const serverValues = useMemo(() => {
    const map: Record<string, Draft> = {};
    for (const row of data?.sections ?? []) {
      map[row.slug] = {
        titleBn: row.titleBn,
        content: row.content ?? "",
        imagePath: row.imagePath ?? "",
        pdfPath: row.pdfPath ?? "",
      };
    }
    return map;
  }, [data]);

  // Per-section drafts (fall back to the server values when untouched).
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [expandedSlug, setExpandedSlug] = useState<string | null>(null);
  const [uploadingSlug, setUploadingSlug] = useState<string | null>(null);
  const [uploadingPdfSlug, setUploadingPdfSlug] = useState<string | null>(null);
  // Bumped whenever the editor must be remounted with fresh server content
  // (after a save that may have been sanitized, or after a reset).
  const [editorEpoch, setEditorEpoch] = useState(0);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin-about"] });

  const publishMutation = useMutation({
    mutationFn: async ({ slug, isPublished }: { slug: string; isPublished: boolean }) => {
      const res = await fetch(`/api/admin/about/${slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "পরিবর্তন করা যায়নি।");
    },
    onSuccess: invalidate,
    onError: (e: Error) => {
      invalidate();
      toast({ title: e.message, variant: "destructive" });
    },
  });

  const reorderMutation = useMutation({
    mutationFn: async (slugs: string[]) => {
      const res = await fetch("/api/admin/about/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: slugs }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "ক্রম সংরক্ষণ করা যায়নি।");
    },
    onSuccess: invalidate,
    onError: (e: Error) => {
      invalidate();
      toast({ title: e.message, variant: "destructive" });
    },
  });

  const saveMutation = useMutation({
    mutationFn: async ({ slug, draft }: { slug: string; draft: Draft }) => {
      const res = await fetch(`/api/admin/about/${slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titleBn: draft.titleBn,
          content: draft.content,
          imagePath: draft.imagePath,
          pdfPath: draft.pdfPath,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; ok?: boolean; section?: AboutRow };
      if (!res.ok) throw new Error(json.error ?? "সংরক্ষণ করা যায়নি।");
      return json;
    },
    onSuccess: (json, vars) => {
      invalidate();
      // The server returns the sanitized content — adopt it as the new draft
      // and remount the editor so what the admin sees matches what is stored.
      if (json.section) {
        const updated = json.section;
        setDrafts((prev) => ({
          ...prev,
          [vars.slug]: {
            titleBn: updated.titleBn,
            content: updated.content ?? "",
            imagePath: updated.imagePath ?? "",
            pdfPath: updated.pdfPath ?? "",
          },
        }));
        setEditorEpoch((e) => e + 1);
      }
      setErrors((prev) => {
        const rest = { ...prev };
        delete rest[vars.slug];
        return rest;
      });
      toast({
        title: "সেকশন সংরক্ষিত হয়েছে",
        description: "পরিবর্তনটি আমাদের সম্পর্কে পাতায় সঙ্গে সঙ্গে দেখা যাবে।",
      });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = ordered.findIndex((s) => s.slug === active.id);
    const to = ordered.findIndex((s) => s.slug === over.id);
    if (from < 0 || to < 0) return;
    const next = arrayMove(ordered, from, to);
    setOrdered(next);
    reorderMutation.mutate(next.map((s) => s.slug));
  }

  function moveSection(index: number, direction: -1 | 1) {
    const to = index + direction;
    if (to < 0 || to >= ordered.length) return;
    const next = arrayMove(ordered, index, to);
    setOrdered(next);
    reorderMutation.mutate(next.map((s) => s.slug));
  }

  function togglePublished(row: AboutRow, isPublished: boolean) {
    setOrdered((prev) => prev.map((s) => (s.slug === row.slug ? { ...s, isPublished } : s)));
    publishMutation.mutate({ slug: row.slug, isPublished });
  }

  function draftOf(row: AboutRow): Draft {
    return drafts[row.slug] ?? serverValues[row.slug] ?? { titleBn: row.titleBn, content: "", imagePath: "", pdfPath: "" };
  }

  function setField(slug: string, field: keyof Draft, value: string) {
    setDrafts((prev) => ({
      ...prev,
      [slug]: { ...(prev[slug] ?? serverValues[slug] ?? { titleBn: "", content: "", imagePath: "", pdfPath: "" }), [field]: value },
    }));
    setErrors((prev) => {
      if (!prev[slug]) return prev;
      const rest = { ...prev };
      delete rest[slug];
      return rest;
    });
  }

  const dirtySlugs = useMemo(() => {
    const dirty = new Set<string>();
    for (const [slug, draft] of Object.entries(drafts)) {
      if (JSON.stringify(draft) !== JSON.stringify(serverValues[slug] ?? {})) dirty.add(slug);
    }
    return dirty;
  }, [drafts, serverValues]);

  async function uploadFile(slug: string, file: File, kind: "image" | "pdf") {
    if (kind === "image") setUploadingSlug(slug);
    else setUploadingPdfSlug(slug);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("folder", "about");
      const res = await fetch("/api/admin/upload", { method: "POST", body: form });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !json.url) throw new Error(json.error ?? "আপলোড করা যায়নি।");
      setField(slug, kind === "image" ? "imagePath" : "pdfPath", json.url);
      toast({
        title: kind === "image" ? "ছবি আপলোড হয়েছে" : "PDF আপলোড হয়েছে",
        description: "সংরক্ষণ করলে নতুন ফাইলটি কার্যকর হবে।",
      });
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    } finally {
      setUploadingSlug(null);
      setUploadingPdfSlug(null);
    }
  }

  function saveSection(row: AboutRow) {
    const draft = draftOf(row);
    const titleError = !draft.titleBn.trim() ? "সেকশনের শিরোনাম দিন।" : draft.titleBn.trim().length > 120 ? "শিরোনাম খুব লম্বা।" : null;
    const contentError = draft.content.length > CONTENT_MAX ? "বিষয়বস্তু খুব লম্বা (সর্বোচ্চ ৬০,০০০ অক্ষর)।" : null;
    if (titleError || contentError) {
      const message = titleError ?? contentError ?? "মান সঠিক নয়।";
      setErrors((prev) => ({ ...prev, [row.slug]: message }));
      toast({ title: "ফর্মে ভুল আছে", description: message, variant: "destructive" });
      return;
    }
    saveMutation.mutate({ slug: row.slug, draft });
  }

  function resetSection(row: AboutRow) {
    setDrafts((prev) => {
      const rest = { ...prev };
      delete rest[row.slug];
      return rest;
    });
    setErrors((prev) => {
      const rest = { ...prev };
      delete rest[row.slug];
      return rest;
    });
    setEditorEpoch((e) => e + 1);
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden /> আমাদের সম্পর্কে সেকশনগুলো লোড হচ্ছে…
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>সেকশনগুলো আনা যায়নি — পৃষ্ঠাটি রিফ্রেশ করে আবার চেষ্টা করুন।</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">আমাদের সম্পর্কে</h1>
        <p className="text-sm text-muted-foreground">
          সমিতির পরিচিতি, ইতিহাস, লক্ষ্য ও উদ্দেশ্য, কার্যক্রম, গঠনতন্ত্র ও ভবিষ্যৎ পরিকল্পনা এখান থেকে লিখুন — টেনে
          ক্রম বদলান, সুইচ দিয়ে প্রকাশ বা লুকান। পরিবর্তনগুলো পাবলিক পাতায় সঙ্গে সঙ্গে প্রযোজ্য হয়।
        </p>
      </header>

      {ordered.length === 0 ? (
        <Alert>
          <AlertDescription>
            এখনো কোনো সেকশন যুক্ত হয়নি — পৃষ্ঠাটি রিফ্রেশ করলে ডিফল্ট ছয়টি সেকশন (পরিচিতি, ইতিহাস, লক্ষ্য ও উদ্দেশ্য,
            কার্যক্রম, গঠনতন্ত্র, ভবিষ্যৎ পরিকল্পনা) স্বয়ংক্রিয়ভাবে যুক্ত হয়ে যাবে।
          </AlertDescription>
        </Alert>
      ) : (
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={ordered.map((s) => s.slug)} strategy={verticalListSortingStrategy}>
          <div className="space-y-3">
            {ordered.map((row, index) => (
              <SortableAboutCard
                key={row.slug}
                row={row}
                index={index}
                total={ordered.length}
                dirty={dirtySlugs.has(row.slug)}
                error={errors[row.slug]}
                saving={saveMutation.isPending && saveMutation.variables?.slug === row.slug}
                uploadingImage={uploadingSlug === row.slug}
                uploadingPdf={uploadingPdfSlug === row.slug}
                reorderPending={reorderMutation.isPending}
                expanded={expandedSlug === row.slug}
                onExpandChange={(open) => setExpandedSlug(open ? row.slug : null)}
                onMove={(dir) => moveSection(index, dir)}
                onToggle={(published) => togglePublished(row, published)}
                onSave={() => saveSection(row)}
                onReset={() => resetSection(row)}
              >
                {expandedSlug === row.slug && (
                  <SectionEditor
                    key={`editor-${row.slug}-${editorEpoch}`}
                    row={row}
                    draft={draftOf(row)}
                    error={errors[row.slug]}
                    saving={saveMutation.isPending && saveMutation.variables?.slug === row.slug}
                    uploadingImage={uploadingSlug === row.slug}
                    uploadingPdf={uploadingPdfSlug === row.slug}
                    onField={(field, value) => setField(row.slug, field, value)}
                    onUploadImage={(file) => uploadFile(row.slug, file, "image")}
                    onUploadPdf={(file) => uploadFile(row.slug, file, "pdf")}
                    onClearPdf={() => setField(row.slug, "pdfPath", "")}
                    onSave={() => saveSection(row)}
                    onReset={() => resetSection(row)}
                  />
                )}
              </SortableAboutCard>
            ))}
          </div>
        </SortableContext>
      </DndContext>
      )}
    </div>
  );
}

// ─── Sortable card ─────────────────────────────────────────────────────────

function SortableAboutCard({
  row,
  index,
  total,
  dirty,
  error,
  saving,
  uploadingImage,
  uploadingPdf,
  reorderPending,
  expanded,
  onExpandChange,
  children,
  onMove,
  onToggle,
  onSave,
  onReset,
}: {
  row: AboutRow;
  index: number;
  total: number;
  dirty: boolean;
  error?: string;
  saving: boolean;
  uploadingImage: boolean;
  uploadingPdf: boolean;
  reorderPending: boolean;
  expanded: boolean;
  onExpandChange: (open: boolean) => void;
  children: React.ReactNode;
  onMove: (dir: -1 | 1) => void;
  onToggle: (published: boolean) => void;
  onSave: () => void;
  onReset: () => void;
}) {
  const key = row.slug as AboutSectionKey;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: row.slug });
  const Icon = ABOUT_ICONS[key] ?? Info;

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "rounded-xl border border-border bg-card shadow-sm transition-shadow",
        isDragging && "z-50 shadow-lg ring-2 ring-gold/60",
        !row.isPublished && "opacity-85",
      )}
    >
      <Collapsible open={expanded} onOpenChange={onExpandChange}>
        <div className="flex flex-wrap items-center gap-2 p-3 sm:gap-3 sm:p-4">
          <button
            type="button"
            className="touch-none rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            aria-label={`${row.titleBn} — টেনে ক্রম পরিবর্তন করুন`}
            {...attributes}
            {...listeners}
          >
            <GripVertical className="size-5" aria-hidden />
          </button>

          <span
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-lg",
              row.isPublished ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
            )}
            aria-hidden
          >
            <Icon className="size-5" />
          </span>

          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-foreground">
              {row.titleBn}
              {dirty && (
                <span
                  className="ml-2 inline-block size-1.5 rounded-full bg-gold align-middle"
                  title="অসংরক্ষিত পরিবর্তন আছে"
                  aria-hidden
                />
              )}
            </p>
            <p className="text-xs text-muted-foreground">
              অবস্থান: {toBn(index + 1)}/{toBn(total)} · {row.isPublished ? "প্রকাশিত" : "অপ্রকাশিত"}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8"
              disabled={index === 0 || reorderPending}
              onClick={() => onMove(-1)}
              aria-label={`${row.titleBn} — এক ধাপ উপরে নিন`}
            >
              <ChevronUp className="size-4" aria-hidden />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8"
              disabled={index === total - 1 || reorderPending}
              onClick={() => onMove(1)}
              aria-label={`${row.titleBn} — এক ধাপ নিচে নিন`}
            >
              <ChevronDown className="size-4" aria-hidden />
            </Button>

            <Switch
              checked={row.isPublished}
              onCheckedChange={onToggle}
              aria-label={`${row.titleBn} — ${row.isPublished ? "অপ্রকাশিত করুন" : "প্রকাশ করুন"}`}
            />

            <CollapsibleTrigger asChild>
              <Button type="button" variant="outline" size="sm" className="gap-1.5">
                <FileText className="size-3.5" aria-hidden /> সম্পাদনা
              </Button>
            </CollapsibleTrigger>
          </div>
        </div>

        <CollapsibleContent>
          <div className="space-y-4 border-t border-border p-4 sm:p-6">{children}</div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}

// ─── Section editor (inside the expanded card) ─────────────────────────────

function SectionEditor({
  row,
  draft,
  error,
  saving,
  uploadingImage,
  uploadingPdf,
  onField,
  onUploadImage,
  onUploadPdf,
  onClearPdf,
  onSave,
  onReset,
}: {
  row: AboutRow;
  draft: Draft;
  error?: string;
  saving: boolean;
  uploadingImage: boolean;
  uploadingPdf: boolean;
  onField: (field: keyof Draft, value: string) => void;
  onUploadImage: (file: File) => void;
  onUploadPdf: (file: File) => void;
  onClearPdf: () => void;
  onSave: () => void;
  onReset: () => void;
}) {
  const pdfInputRef = useRef<HTMLInputElement>(null);
  // Captured once at mount — the MDXEditor markdown prop must stay stable
  // while editing; live changes flow one-way (editor → parent) via onField.
  const [initialContent] = useState(() => draft.content);

  return (
    <div className="space-y-5">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-1.5">
        <Label htmlFor={`about-title-${row.slug}`}>সেকশনের শিরোনাম</Label>
        <Input
          id={`about-title-${row.slug}`}
          value={draft.titleBn}
          maxLength={120}
          onChange={(e) => onField("titleBn", e.target.value)}
          placeholder={ABOUT_SECTION_LABELS_BN[row.slug as AboutSectionKey]}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`about-editor-${row.slug}`}>বিষয়বস্তু (রিচ টেক্সট)</Label>
        <RichTextEditor
          id={`about-editor-${row.slug}`}
          initialMarkdown={initialContent}
          onChange={(markdown) => onField("content", markdown)}
        />
        <p className="text-xs text-muted-foreground">
          অক্ষর: {toBn(draft.content.length)}/{toBn(CONTENT_MAX)} · শিরোনাম, তালিকা, লিংক ও ছবি ব্যবহার করা যাবে।
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`about-image-${row.slug}`}>সেকশনের ছবি (ঐচ্ছিক)</Label>
        <ImageField
          id={`about-image-${row.slug}`}
          value={draft.imagePath}
          busy={uploadingImage}
          invalid={false}
          onPick={(file) => onUploadImage(file)}
          onClear={() => onField("imagePath", "")}
        />
      </div>

      <div className="rounded-lg border border-border bg-muted/30 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden>
            <FileText className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">গঠনতন্ত্র / সংযুক্তি PDF (ঐচ্ছিক)</p>
            <p className="truncate text-xs text-muted-foreground">
              {draft.pdfPath
                ? draft.pdfPath.split("/").pop() + " — সংরক্ষণ করলে পাবলিক পাতায় ডাউনলোড বাটন দেখা যাবে।"
                : "কোনো ফাইল যুক্ত হয়নি — আপলোড করলে পাবলিক পাতায় ডাউনলোড বাটন দেখা যাবে।"}
            </p>
          </div>
          {draft.pdfPath && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8"
              onClick={onClearPdf}
              aria-label="PDF সরান"
            >
              <Trash2 className="size-4" aria-hidden />
            </Button>
          )}
          <input
            ref={pdfInputRef}
            id={`about-pdf-${row.slug}`}
            type="file"
            accept="application/pdf"
            className="sr-only"
            aria-label="PDF আপলোড করুন"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadPdf(file);
              e.target.value = "";
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => pdfInputRef.current?.click()}
            disabled={uploadingPdf}
          >
            {uploadingPdf ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />}
            আপলোড
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">সর্বোচ্চ ৫ মেগাবাইট — শুধু PDF (.pdf) ফাইল।</p>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
        <Button type="button" onClick={onSave} disabled={saving || uploadingImage || uploadingPdf} className="min-h-11 gap-2">
          {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
          সংরক্ষণ করুন
        </Button>
        <Button type="button" variant="ghost" onClick={onReset} disabled={saving}>
          বাতিল
        </Button>
        <p className="ml-auto text-xs text-muted-foreground">প্রকাশের জন্য উপরের সুইচ চালু করুন</p>
      </div>
    </div>
  );
}
