"use client";

/**
 * ComplaintForm — §S12-a public submission form (Bengali).
 * Optional attachment is uploaded first through the rate-limited public
 * route, then the complaint is submitted; the success screen shows the
 * tracking ID prominently with a copy button (acceptance criterion).
 */
import { useRef, useState } from "react";
import Link from "next/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toBn as formatBnNumber, formatBnBytes } from "@/lib/bangla";
import { cn } from "@/lib/utils";
import {
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileText,
  Loader2,
  Paperclip,
  Send,
  ShieldCheck,
  Trash2,
} from "lucide-react";

export type ComplaintCategoryOption = { id: number; nameBn: string };

const MAX_DESCRIPTION = 3000;
const IMAGE_MAX = 2 * 1024 * 1024;
const PDF_MAX = 5 * 1024 * 1024;
const ACCEPTED = "image/jpeg,image/png,image/webp,application/pdf";

type AttachmentMeta = { url: string; originalName: string; mimeType: string; size: number };

type FormState = {
  name: string;
  phone: string;
  businessName: string;
  categoryId: string;
  description: string;
};

const EMPTY_FORM: FormState = { name: "", phone: "", businessName: "", categoryId: "", description: "" };

export function ComplaintForm({ categories }: { categories: ComplaintCategoryOption[] }) {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [doneTrackingId, setDoneTrackingId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const busy = uploading || submitting;

  const set = (key: keyof FormState) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  function pickFile(next: File | null) {
    setError(null);
    if (!next) {
      setFile(null);
      return;
    }
    const isPdf = next.type === "application/pdf";
    const isImage = ["image/jpeg", "image/png", "image/webp"].includes(next.type);
    if (!isPdf && !isImage) {
      setError("অ্যাটাচমেন্ট শুধু JPG, PNG, WebP ছবি অথবা PDF ফাইল হতে পারে।");
      return;
    }
    const max = isPdf ? PDF_MAX : IMAGE_MAX;
    if (next.size > max) {
      setError(isPdf ? "PDF ফাইল খুব বড় — সর্বোচ্চ ৫ মেগাবাইট।" : "ছবিটি খুব বড় — সর্বোচ্চ ২ মেগাবাইট।");
      return;
    }
    setFile(next);
  }

  async function uploadAttachment(): Promise<AttachmentMeta | null> {
    if (!file) return null;
    const body = new FormData();
    body.append("file", file);
    const res = await fetch("/api/complaints/attachment", { method: "POST", body });
    const json = (await res.json().catch(() => ({}))) as Partial<AttachmentMeta> & { error?: string };
    if (!res.ok || !json.url) throw new Error(json.error ?? "অ্যাটাচমেন্ট আপলোড করা যায়নি।");
    return { url: json.url, originalName: json.originalName ?? file.name, mimeType: json.mimeType ?? file.type, size: json.size ?? file.size };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const attachment = await uploadAttachment();
      const res = await fetch("/api/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          phone: form.phone,
          businessName: form.businessName,
          categoryId: form.categoryId,
          description: form.description,
          attachment,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; trackingId?: string; error?: string };
      if (!res.ok || !json.trackingId) {
        throw new Error(json.error ?? "অভিযোগ জমা দেওয়া যায়নি — আবার চেষ্টা করুন।");
      }
      setDoneTrackingId(json.trackingId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "অভিযোগ জমা দেওয়া যায়নি — আবার চেষ্টা করুন।");
    } finally {
      setSubmitting(false);
      setUploading(false);
    }
  }

  async function copyTrackingId() {
    if (!doneTrackingId) return;
    try {
      await navigator.clipboard.writeText(doneTrackingId);
    } catch {
      const el = document.createElement("textarea");
      el.value = doneTrackingId;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  function resetForm() {
    setForm(EMPTY_FORM);
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setDoneTrackingId(null);
    setCopied(false);
    setError(null);
  }

  // ── Success screen ────────────────────────────────────────────────────────
  if (doneTrackingId) {
    return (
      <div className="rounded-2xl border border-primary/25 bg-card p-6 text-center shadow-sm sm:p-10" role="status">
        <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
          <CheckCircle2 className="h-9 w-9" aria-hidden />
        </span>
        <h2 className="font-heading text-2xl font-bold text-foreground">আপনার অভিযোগ গ্রহণ করা হয়েছে</h2>
        <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-muted-foreground">
          সমিতির সংশ্লিষ্ট কর্তৃপক্ষ শীঘ্রই আপনার অভিযোগটি পর্যালোচনা করবেন। অগ্রগতি দেখতে নিচের ট্র্যাকিং আইডিটি সংরক্ষণ করুন।
        </p>

        <div className="mx-auto mt-6 max-w-sm rounded-xl border border-gold/40 bg-gold/10 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">আপনার ট্র্যাকিং আইডি</p>
          <p dir="ltr" className="mt-1 font-mono text-2xl font-bold tracking-wider text-primary">
            {doneTrackingId}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={copyTrackingId}
            className="mt-3 border-primary/30 text-primary hover:bg-primary hover:text-primary-foreground"
            aria-label="ট্র্যাকিং আইডি কপি করুন"
          >
            {copied ? <ClipboardCheck className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copied ? "কপি হয়েছে" : "আইডি কপি করুন"}
          </Button>
        </div>

        <p className="mt-4 text-sm text-muted-foreground">
          অবস্থা দেখতে এই আইডি এবং আপনার মোবাইল নম্বর ব্যবহার করুন।
        </p>

        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Button asChild className="h-11 bg-primary px-6 text-primary-foreground hover:bg-primary/90">
            <Link href="/complaints/track">
              <ShieldCheck className="size-4" aria-hidden /> অভিযোগের অবস্থা দেখুন
            </Link>
          </Button>
          <Button type="button" variant="outline" className="h-11 px-6" onClick={resetForm}>
            নতুন অভিযোগ করুন
          </Button>
        </div>
      </div>
    );
  }

  // ── Form ──────────────────────────────────────────────────────────────────
  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7" noValidate>
      <h2 className="font-heading text-xl font-bold text-foreground">অভিযোগ ফর্ম</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        নিচের তথ্যগুলো পূরণ করুন। আপনার তথ্য সমিতির অভ্যন্তরেই সংরক্ষিত থাকবে — জনসমক্ষে প্রকাশ করা হয় না।
      </p>

      {error && (
        <Alert variant="destructive" className="mt-4" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="complaint-name">আপনার নাম <span className="text-destructive" aria-hidden>*</span></Label>
          <Input
            id="complaint-name"
            value={form.name}
            onChange={(e) => set("name")(e.target.value)}
            placeholder="পুরো নাম লিখুন"
            maxLength={100}
            required
            className="bg-white"
            disabled={busy}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="complaint-phone">মোবাইল নম্বর <span className="text-destructive" aria-hidden>*</span></Label>
          <Input
            id="complaint-phone"
            type="tel"
            dir="ltr"
            inputMode="tel"
            value={form.phone}
            onChange={(e) => set("phone")(e.target.value)}
            placeholder="01712345678"
            maxLength={24}
            required
            className="bg-white font-mono"
            disabled={busy}
          />
          <p className="text-xs text-muted-foreground">অবস্থা দেখার সময় এই নম্বরটি লাগবে — যে নম্বর দেবেন সেটিই ব্যবহার করুন।</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="complaint-business">প্রতিষ্ঠান / ব্যবসার নাম (প্রযোজ্য হলে)</Label>
          <Input
            id="complaint-business"
            value={form.businessName}
            onChange={(e) => set("businessName")(e.target.value)}
            placeholder="আড়তদার / প্রতিষ্ঠানের নাম"
            maxLength={150}
            className="bg-white"
            disabled={busy}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="complaint-category">অভিযোগের ধরন <span className="text-destructive" aria-hidden>*</span></Label>
          <Select value={form.categoryId} onValueChange={set("categoryId")} disabled={busy}>
            <SelectTrigger id="complaint-category" className="w-full bg-white" aria-label="অভিযোগের ধরন নির্বাচন করুন">
              <SelectValue placeholder="ধরন নির্বাচন করুন" />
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

      <div className="mt-5 space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <Label htmlFor="complaint-description">বিস্তারিত বিবরণ <span className="text-destructive" aria-hidden>*</span></Label>
          <span className={cn("text-xs", form.description.length > MAX_DESCRIPTION ? "font-semibold text-destructive" : "text-muted-foreground")}>
            {formatBnNumber(form.description.length)}/{formatBnNumber(MAX_DESCRIPTION)} অক্ষর
          </span>
        </div>
        <Textarea
          id="complaint-description"
          value={form.description}
          onChange={(e) => set("description")(e.target.value.slice(0, MAX_DESCRIPTION + 100))}
          placeholder="ঘটনার সময়, স্থান ও বিস্তারিত বিবরণ লিখুন (কমপক্ষে ২০ অক্ষর)…"
          rows={6}
          required
          className="resize-y bg-white"
          disabled={busy}
          aria-describedby="complaint-description-hint"
        />
        <p id="complaint-description-hint" className="text-xs text-muted-foreground">
          যত বিস্তারিত লিখবেন, সমাধান তত দ্রুত পাবেন। অসম্মানজনক ভাষা এড়িয়ে চলুন।
        </p>
      </div>

      <div className="mt-5 space-y-1.5">
        <Label htmlFor="complaint-file">অ্যাটাচমেন্ট (ঐচ্ছিক)</Label>
        <input
          ref={fileInputRef}
          id="complaint-file"
          type="file"
          accept={ACCEPTED}
          onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
          className="sr-only"
          disabled={busy}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
            className="h-11"
            aria-label="অ্যাটাচমেন্ট ফাইল নির্বাচন করুন"
          >
            <Paperclip className="size-4" aria-hidden /> ফাইল নির্বাচন করুন
          </Button>
          <span className="text-xs text-muted-foreground">ছবি JPG/PNG/WebP (সর্বোচ্চ ২ মেগাবাইট) অথবা PDF (সর্বোচ্চ ৫ মেগাবাইট)</span>
        </div>
        {file && (
          <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-border bg-secondary/50 px-3 py-2">
            <span className="flex min-w-0 items-center gap-2 text-sm text-foreground">
              <FileText className="size-4 shrink-0 text-primary" aria-hidden />
              <span className="truncate">{file.name}</span>
              <span dir="ltr" className="shrink-0 text-xs text-muted-foreground">
                ({formatBnBytes(file.size)})
              </span>
            </span>
            <Button type="button" variant="ghost" size="icon" onClick={() => pickFile(null)} disabled={busy} aria-label="অ্যাটাচমেন্ট সরান" className="size-9 text-destructive hover:bg-destructive/10">
              <Trash2 className="size-4" aria-hidden />
            </Button>
          </div>
        )}
      </div>

      <Button
        type="submit"
        size="lg"
        disabled={busy}
        className="mt-6 h-12 w-full bg-primary text-base text-primary-foreground hover:bg-primary/90 sm:w-auto sm:px-10"
      >
        {submitting ? (
          <>
            <Loader2 className="size-5 animate-spin" aria-hidden /> জমা দেওয়া হচ্ছে…
          </>
        ) : uploading ? (
          <>
            <Loader2 className="size-5 animate-spin" aria-hidden /> ফাইল আপলোড হচ্ছে…
          </>
        ) : (
          <>
            <Send className="size-5" aria-hidden /> অভিযোগ জমা দিন
          </>
        )}
      </Button>
    </form>
  );
}
