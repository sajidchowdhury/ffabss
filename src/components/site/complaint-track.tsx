"use client";

/**
 * ComplaintTrack — §S12-a status lookup (Bengali).
 * Tracking ID + mobile → privacy-safe status card + history timeline.
 * The timeline shows only status steps and dates — never the complaint
 * content (§6.2/§9).
 */
import { useState } from "react";
import Link from "next/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { toBn, formatBnDateTime } from "@/lib/bangla";
import {
  COMPLAINT_STATUS_DESCRIPTIONS_BN,
  COMPLAINT_STATUS_LABELS_BN,
  COMPLAINT_WORKFLOW,
  type ComplaintStatus,
} from "@/lib/validation";
import {
  BadgeCheck,
  Check,
  CircleDot,
  Clock,
  FolderSearch,
  Loader2,
  Search,
  ShieldCheck,
} from "lucide-react";

type TrackResult = {
  trackingId: string;
  status: ComplaintStatus;
  categoryNameBn: string;
  submittedAt: string;
  lastUpdatedAt: string;
  history: { id: number; toStatus: ComplaintStatus; createdAt: string }[];
};

const STATUS_STYLES: Record<ComplaintStatus, string> = {
  NEW: "bg-gold/15 text-gold border-gold/40",
  UNDER_REVIEW: "bg-secondary text-secondary-foreground border-border",
  IN_PROGRESS: "bg-primary/10 text-primary border-primary/30",
  RESOLVED: "bg-emerald-600/10 text-emerald-700 border-emerald-600/30",
  CLOSED: "bg-muted text-muted-foreground border-border",
};

export function ComplaintTrack() {
  const [trackingId, setTrackingId] = useState("");
  const [phone, setPhone] = useState("");
  const [result, setResult] = useState<TrackResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setNotFound(false);
    setLoading(true);
    try {
      const res = await fetch("/api/complaints/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackingId, phone }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; complaint?: TrackResult; error?: string };
      if (!res.ok || !json.complaint) {
        if (res.status === 404) setNotFound(true);
        throw new Error(json.error ?? "অভিযোগ খুঁজে পাওয়া যায়নি।");
      }
      setResult(json.complaint);
    } catch (err) {
      setError(err instanceof Error ? err.message : "অভিযোগ খুঁজে পাওয়া যায়নি।");
    } finally {
      setLoading(false);
    }
  }

  const currentStep = result ? COMPLAINT_WORKFLOW.indexOf(result.status) : -1;

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7" noValidate>
        <h2 className="font-heading text-xl font-bold text-foreground">অভিযোগের অবস্থা দেখুন</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          অভিযোগ জমা দেওয়ার সময় পাওয়া <strong className="font-semibold text-foreground">ট্র্যাকিং আইডি</strong> এবং আপনার{" "}
          <strong className="font-semibold text-foreground">মোবাইল নম্বর</strong> দিন।
        </p>

        {error && (
          <Alert variant="destructive" className="mt-4" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="track-id">ট্র্যাকিং আইডি <span className="text-destructive" aria-hidden>*</span></Label>
            <Input
              id="track-id"
              dir="ltr"
              value={trackingId}
              onChange={(e) => setTrackingId(e.target.value)}
              placeholder="FABSS-C-2025-0001"
              maxLength={30}
              required
              className="bg-white font-mono tracking-wider"
              disabled={loading}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="track-phone">মোবাইল নম্বর <span className="text-destructive" aria-hidden>*</span></Label>
            <Input
              id="track-phone"
              type="tel"
              dir="ltr"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01712345678"
              maxLength={24}
              required
              className="bg-white font-mono"
              disabled={loading}
            />
          </div>
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={loading}
          className="mt-6 h-12 w-full bg-primary text-base text-primary-foreground hover:bg-primary/90 sm:w-auto sm:px-10"
        >
          {loading ? (
            <>
              <Loader2 className="size-5 animate-spin" aria-hidden /> খোঁজা হচ্ছে…
            </>
          ) : (
            <>
              <Search className="size-5" aria-hidden /> অবস্থা দেখুন
            </>
          )}
        </Button>
      </form>

      {notFound && !result && (
        <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gold/10 text-gold" aria-hidden>
            <FolderSearch className="h-6 w-6" />
          </span>
          <p className="font-heading text-lg font-semibold text-foreground">কোনো অভিযোগ পাওয়া যায়নি</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
            ট্র্যাকিং আইডি ও মোবাইল নম্বর আবার যাচাই করুন — দুটি অবশ্যই অভিযোগ জমা দেওয়ার সময় ব্যবহৃত তথ্যের সাথে মিলতে হবে।
          </p>
        </div>
      )}

      {result && (
        <div className="space-y-5" aria-live="polite">
          {/* Status card */}
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">ট্র্যাকিং আইডি</p>
                <p dir="ltr" className="font-mono text-xl font-bold tracking-wider text-primary">
                  {result.trackingId}
                </p>
              </div>
              <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-bold", STATUS_STYLES[result.status])}>
                <BadgeCheck className="size-4" aria-hidden />
                {COMPLAINT_STATUS_LABELS_BN[result.status]}
              </span>
            </div>
            <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted-foreground">অভিযোগের ধরন</dt>
                <dd className="mt-0.5 font-semibold text-foreground">{result.categoryNameBn}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">জমা দেওয়া হয়েছে</dt>
                <dd className="mt-0.5 font-semibold text-foreground">{formatBnDateTime(result.submittedAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">সর্বশেষ হালনাগাদ</dt>
                <dd className="mt-0.5 font-semibold text-foreground">{formatBnDateTime(result.lastUpdatedAt)}</dd>
              </div>
            </dl>
            <p className="mt-4 rounded-lg bg-secondary/60 px-4 py-3 text-sm leading-relaxed text-secondary-foreground">
              {COMPLAINT_STATUS_DESCRIPTIONS_BN[result.status]}
            </p>
          </div>

          {/* History timeline */}
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
            <h3 className="font-heading text-lg font-bold text-foreground">অগ্রগতির ধাপসমূহ</h3>
            <ol className="relative mt-5 space-y-0">
              {COMPLAINT_WORKFLOW.map((status, index) => {
                const entry = [...result.history].reverse().find((h) => h.toStatus === status);
                const reached = entry !== undefined;
                const isCurrent = status === result.status;
                const isLast = index === COMPLAINT_WORKFLOW.length - 1;
                return (
                  <li key={status} className="relative flex gap-4 pb-7 last:pb-0">
                    {!isLast && (
                      <span
                        className={cn("absolute left-[15px] top-9 h-[calc(100%-2.25rem)] w-0.5", reached ? "bg-primary/40" : "bg-border")}
                        aria-hidden
                      />
                    )}
                    <span
                      className={cn(
                        "relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border-2",
                        reached ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground",
                      )}
                      aria-hidden
                    >
                      {reached ? <Check className="size-4" /> : <CircleDot className="size-4" />}
                    </span>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className={cn("font-semibold", reached ? "text-foreground" : "text-muted-foreground")}>
                          {toBn(index + 1)}. {COMPLAINT_STATUS_LABELS_BN[status]}
                          {isCurrent && <span className="ml-2 rounded-full bg-gold/15 px-2 py-0.5 text-[11px] font-bold text-gold">বর্তমান অবস্থা</span>}
                        </p>
                      </div>
                      <p className="mt-0.5 text-sm text-muted-foreground">{COMPLAINT_STATUS_DESCRIPTIONS_BN[status]}</p>
                      {entry && (
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Clock className="size-3" aria-hidden /> {formatBnDateTime(entry.createdAt)}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
            {currentStep === COMPLAINT_WORKFLOW.length - 1 && (
              <p className="mt-4 rounded-lg bg-secondary/60 px-4 py-3 text-sm text-secondary-foreground">
                আপনার অভিযোগটি নিষ্পত্তি হয়েছে। সহযোগিতার জন্য ধন্যবাদ।
              </p>
            )}
          </div>
        </div>
      )}

      <p className="text-center text-sm text-muted-foreground">
        ট্র্যাকিং আইডি হাতে নেই?{" "}
        <Link href="/complaints" className="font-semibold text-primary underline-offset-4 hover:underline">
          নতুন অভিযোগ জমা দিন
        </Link>
      </p>
    </div>
  );
}
