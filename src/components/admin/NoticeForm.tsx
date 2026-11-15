"use client";

/**
 * NoticeForm — §S11-a create/edit form used by /admin/notices/new and
 * /admin/notices/[id]/edit. Rich Bengali markdown content (MDXEditor),
 * category, excerpt, scheduled publishing (publishAt), pin/important
 * toggles and multi-attachment uploads (PDF/images, folder=notices).
 */
import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import { useToast } from "@/hooks/use-toast";
import { noticeCreateSchema, NOTICE_STATUSES, NOTICE_STATUS_LABELS_BN } from "@/lib/validation";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  FileText,
  ImageIcon,
  Loader2,
  Megaphone,
  Paperclip,
  Pin,
  Save,
  Star,
  Trash2,
  Upload,
} from "lucide-react";

export type NoticeFormCategory = { id: number; nameBn: string };

export type ExistingAttachment = {
  id: number;
  filePath: string;
  originalName: string;
  mimeType: string;
  size: number;
};

export type NoticeFormInitial = {
  id?: number;
  titleBn: string;
  slug: string;
  categoryId: string;
  excerpt: string;
  content: string;
  status: (typeof NOTICE_STATUSES)[number];
  isPinned: boolean;
  isImportant: boolean;
  /** ISO string or null. */
  publishAt: string | null;
  attachments: ExistingAttachment[];
};

export const EMPTY_NOTICE: NoticeFormInitial = {
  titleBn: "",
  slug: "",
  categoryId: "",
  excerpt: "",
  content: "",
  status: "DRAFT",
  isPinned: false,
  isImportant: false,
  publishAt: null,
  attachments: [],
};

type PendingAttachment = { filePath: string; originalName: string; mimeType: string; size: number };

/** ISO → datetime-local input value (local time). */
function toLocalInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function NoticeForm({
  mode,
  initial,
  categories,
}: {
  mode: "create" | "edit";
  initial: NoticeFormInitial;
  categories: NoticeFormCategory[];
}) {
  const { toast } = useToast();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<NoticeFormInitial>(initial);
  const [publishAtInput, setPublishAtInput] = useState(toLocalInputValue(initial.publishAt));
  const [pending, setPending] = useState<PendingAttachment[]>([]);
  const [removedIds, setRemovedIds] = useState<number[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);

  const set = <K extends keyof NoticeFormInitial>(key: K, value: NoticeFormInitial[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const uploadFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      setUploading(true);
      try {
        for (const file of Array.from(files)) {
          const body = new FormData();
          body.append("file", file);
          body.append("folder", "notices");
          const res = await fetch("/api/admin/upload", { method: "POST", body });
          const json = (await res.json().catch(() => ({}))) as {
            url?: string;
            originalName?: string;
            mimeType?: string;
            size?: number;
            error?: string;
          };
          if (!res.ok || !json.url) throw new Error(json.error ?? "আপলোড করা যায়নি।");
          setPending((prev) => [
            ...prev,
            {
              filePath: json.url as string,
              originalName: json.originalName ?? file.name,
              mimeType: json.mimeType ?? file.type,
              size: json.size ?? file.size,
            },
          ]);
        }
        toast({ title: "ফাইল যুক্ত হয়েছে", description: "সংরক্ষণ করলে নোটিশের সঙ্গে যুক্ত হবে।" });
      } catch (e) {
        toast({ title: (e as Error).message, variant: "destructive" });
      } finally {
        setUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    },
    [toast],
  );

  async function submit() {
    const payload = {
      titleBn: form.titleBn,
      slug: form.slug,
      categoryId: form.categoryId ? Number(form.categoryId) : "",
      excerpt: form.excerpt,
      content: form.content,
      status: form.status,
      isPinned: form.isPinned,
      isImportant: form.isImportant,
      publishAt: publishAtInput,
      ...(mode === "create" ? { attachments: pending } : {}),
    };

    const parsed = noticeCreateSchema.safeParse(payload);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "মান সঠিক নয়।");
      return;
    }
    setFormError(null);
    setSaving(true);

    try {
      const res = await fetch(mode === "create" ? "/api/admin/notices" : `/api/admin/notices/${initial.id}`, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "create"
            ? parsed.data
            : { ...parsed.data, addAttachments: pending, removeAttachmentIds: removedIds },
        ),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "সংরক্ষণ করা যায়নি।");

      toast({
        title: mode === "create" ? "নোটিশ তৈরি হয়েছে" : "নোটিশ সংরক্ষিত হয়েছে",
        description: "পরিবর্তনগুলো পাবলিক নোটিশ বোর্ডে প্রতিফলিত হবে।",
      });
      router.push("/admin/notices");
      router.refresh();
    } catch (e) {
      setFormError((e as Error).message);
      setSaving(false);
    }
  }

  if (loadError) {
    return (
      <Alert variant="destructive">
        <AlertDescription>নোটিশের তথ্য আনা যায়নি — পৃষ্ঠাটি রিফ্রেশ করে আবার চেষ্টা করুন।</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="icon" className="shrink-0" aria-label="নোটিশ তালিকায় ফিরে যান">
          <Link href="/admin/notices">
            <ArrowLeft className="size-4" aria-hidden />
          </Link>
        </Button>
        <div>
          <h1 className="font-heading text-2xl font-bold text-foreground">
            {mode === "create" ? "নতুন নোটিশ" : "নোটিশ সম্পাদনা"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {mode === "create"
              ? "সমিতির নতুন বিজ্ঞপ্তি তৈরি করুন — প্রকাশের আগে খসড়া হিসেবে সংরক্ষণ করা যায়।"
              : "নোটিশের তথ্য হালনাগাদ করুন — প্রকাশের তারিখ বদলে নির্ধারিত প্রকাশও সম্ভব।"}
          </p>
        </div>
      </div>

      <div className="space-y-6 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
        {/* Title */}
        <div className="space-y-1.5">
          <Label htmlFor="notice-title">শিরোনাম *</Label>
          <Input
            id="notice-title"
            value={form.titleBn}
            onChange={(e) => set("titleBn", e.target.value)}
            placeholder="যেমন: ত্রৈমাসিক সাধারণ সভার আহ্বান"
            className="bg-white"
            maxLength={200}
          />
        </div>

        {/* Slug + category */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="notice-slug">স্লাগ (ইংরেজি, ঐচ্ছিক)</Label>
            <Input
              id="notice-slug"
              value={form.slug}
              onChange={(e) => set("slug", e.target.value)}
              placeholder="খালি রাখলে স্বয়ংক্রিয়ভাবে তৈরি হবে"
              className="bg-white"
              dir="ltr"
            />
            <p className="text-xs text-muted-foreground">
              নোটিশের লিংক হবে: <span dir="ltr">/notices/{form.slug || "…"}</span>
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notice-category">ক্যাটাগরি *</Label>
            <Select
              value={form.categoryId}
              onValueChange={(v) => set("categoryId", v)}
            >
              <SelectTrigger id="notice-category" className="w-full bg-white" aria-label="নোটিশ ক্যাটাগরি">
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

        {/* Excerpt */}
        <div className="space-y-1.5">
          <Label htmlFor="notice-excerpt">সারসংক্ষেপ (ঐচ্ছিক)</Label>
          <Textarea
            id="notice-excerpt"
            value={form.excerpt}
            onChange={(e) => set("excerpt", e.target.value)}
            placeholder="তালিকায় দেখানোর জন্য এক-দুই বাক্যের সারাংশ"
            rows={2}
            className="bg-white"
            maxLength={500}
          />
        </div>

        {/* Content */}
        <div className="space-y-1.5">
          <Label htmlFor="notice-content">বিষয়বস্তু *</Label>
          <RichTextEditor
            id="notice-content"
            initialMarkdown={form.content}
            onChange={(markdown) => set("content", markdown)}
            className="min-h-[14rem]"
          />
        </div>

        {/* Status + publishAt */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="notice-status">অবস্থা</Label>
            <Select value={form.status} onValueChange={(v) => set("status", v as NoticeFormInitial["status"])}>
              <SelectTrigger id="notice-status" className="w-full bg-white" aria-label="নোটিশের অবস্থা">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {NOTICE_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {NOTICE_STATUS_LABELS_BN[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="notice-publishAt">প্রকাশের তারিখ ও সময়</Label>
            <input
              id="notice-publishAt"
              type="datetime-local"
              value={publishAtInput}
              onChange={(e) => setPublishAtInput(e.target.value)}
              className="h-10 w-full rounded-md border border-input bg-white px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/40"
            />
            <p className="text-xs leading-relaxed text-muted-foreground">
              {form.status === "PUBLISHED"
                ? "খালি রাখলে সংরক্ষণের সময়ই প্রকাশ পাবে; ভবিষ্যতের তারিখ দিলে নির্ধারিত সময়ে স্বয়ংক্রিয়ভাবে প্রকাশ পাবে।"
                : "খসড়া বা সংরক্ষিত নোটিশের ক্ষেত্রে প্রকাশের সময় পরে নির্ধারণ করা যাবে।"}
            </p>
          </div>
        </div>

        {/* Flags */}
        <div className="grid gap-4 rounded-xl border border-border bg-background/60 p-4 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Pin className="size-4 text-gold" aria-hidden />
              <Label htmlFor="notice-pinned" className="cursor-pointer">
                পিন করা (তালিকার শীর্ষে)
              </Label>
            </div>
            <Switch id="notice-pinned" checked={form.isPinned} onCheckedChange={(v) => set("isPinned", v)} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Star className="size-4 text-destructive" aria-hidden />
              <Label htmlFor="notice-important" className="cursor-pointer">
                গুরুত্বপূর্ণ ব্যাজ
              </Label>
            </div>
            <Switch id="notice-important" checked={form.isImportant} onCheckedChange={(v) => set("isImportant", v)} />
          </div>
        </div>

        {/* Attachments */}
        <div className="space-y-3">
          <Label>অ্যাটাচমেন্ট (PDF / ছবি, সর্বোচ্চ ১০টি)</Label>
          <div className="rounded-xl border border-dashed border-border bg-background/60 p-4">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,application/pdf,image/jpeg,image/png,image/webp"
              className="sr-only"
              id="notice-attachments"
              onChange={(e) => uploadFiles(e.target.files)}
            />
            <label
              htmlFor="notice-attachments"
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg px-4 py-6 text-center transition-colors hover:bg-secondary/60",
                uploading && "pointer-events-none opacity-60",
              )}
            >
              <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary" aria-hidden>
                {uploading ? <Loader2 className="size-5 animate-spin" /> : <Upload className="size-5" />}
              </span>
              <span className="text-sm font-semibold text-foreground">
                {uploading ? "আপলোড হচ্ছে…" : "ক্লিক করে ফাইল নির্বাচন করুন"}
              </span>
              <span className="text-xs text-muted-foreground">JPG, PNG, WebP ছবি (সর্বোচ্চ ২ MB) অথবা PDF (সর্বোচ্চ ৫ MB)</span>
            </label>
          </div>

          {(form.attachments.length > 0 || pending.length > 0) && (
            <ul className="space-y-2">
              {form.attachments
                .filter((a) => !removedIds.includes(a.id))
                .map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center gap-3 rounded-lg border border-border bg-background px-3 py-2"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-secondary text-secondary-foreground" aria-hidden>
                      {a.mimeType === "application/pdf" ? <FileText className="size-4" /> : <ImageIcon className="size-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{a.originalName}</p>
                      <p className="text-xs text-muted-foreground">{formatBytes(a.size)}</p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-destructive hover:bg-destructive/10"
                      onClick={() => setRemovedIds((prev) => [...prev, a.id])}
                      aria-label={`${a.originalName} — সরান`}
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </Button>
                  </li>
                ))}
              {pending.map((a, index) => (
                <li
                  key={`${a.filePath}-${index}`}
                  className="flex items-center gap-3 rounded-lg border border-gold/40 bg-gold/5 px-3 py-2"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-gold/15 text-gold" aria-hidden>
                    {a.mimeType === "application/pdf" ? <FileText className="size-4" /> : <ImageIcon className="size-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{a.originalName}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatBytes(a.size)} · নতুন
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8 text-destructive hover:bg-destructive/10"
                    onClick={() => setPending((prev) => prev.filter((_, i) => i !== index))}
                    aria-label={`${a.originalName} — বাদ দিন`}
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {formError && <p className="text-sm font-medium text-destructive">{formError}</p>}

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
          <Button asChild variant="ghost" disabled={saving}>
            <Link href="/admin/notices">বাতিল</Link>
          </Button>
          <Button
            type="button"
            onClick={submit}
            disabled={saving || uploading}
            className="min-w-40 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
            {mode === "create" ? "নোটিশ তৈরি করুন" : "পরিবর্তন সংরক্ষণ করুন"}
          </Button>
        </div>
      </div>

      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Megaphone className="size-3.5" aria-hidden />
        খসড়া নোটিশ কেবল প্রশাসক প্যানেলে দেখা যায়; প্রকাশিত হলে সাইটের নোটিশ বোর্ডে চলে আসে।
        <Paperclip className="size-3.5" aria-hidden />
      </p>
    </div>
  );
}
