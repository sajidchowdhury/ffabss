"use client";

/**
 * ComplaintDetailView — §S12-b complaint workspace.
 * Left: original submission (immutable evidence) + attachment viewer with
 * safe download. Right: workflow (status stepper + transition with note),
 * assignment, internal notes, resolution note. Bottom: the append-only
 * history timeline — entries can never be edited or deleted (§6.2).
 */
import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { formatBnDateTime, toBn } from "@/lib/bangla";
import { ROLE_LABELS_BN, type Role } from "@/lib/rbac";
import {
  COMPLAINT_STATUS_DESCRIPTIONS_BN,
  COMPLAINT_STATUS_LABELS_BN,
  COMPLAINT_STATUSES,
  COMPLAINT_WORKFLOW,
  type ComplaintStatus,
} from "@/lib/validation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Download,
  FileText,
  History,
  Loader2,
  Lock,
  Save,
  ScrollText,
  ShieldAlert,
  UserRound,
} from "lucide-react";

type HistoryEntry = {
  id: number;
  fromStatus: string | null;
  toStatus: ComplaintStatus;
  note: string | null;
  createdAt: string;
  changedBy: { name: string; role: string } | null;
};

type DetailComplaint = {
  id: number;
  trackingId: string;
  name: string;
  phone: string;
  businessName: string | null;
  categoryId: number;
  category: { id: number; nameBn: string };
  description: string;
  attachmentPath: string | null;
  attachment: { filePath: string; originalName: string; mimeType: string; size: number } | null;
  status: ComplaintStatus;
  assignedToId: number | null;
  assignedTo: { id: number; name: string; role: string } | null;
  resolutionNote: string | null;
  adminNotes: string | null;
  createdAt: string;
  updatedAt: string;
  statusHistory: HistoryEntry[];
};

type Assignee = { id: number; name: string; role: string; roleLabelBn: string };

const STATUS_STYLES: Record<ComplaintStatus, string> = {
  NEW: "bg-gold/15 text-gold border-gold/40",
  UNDER_REVIEW: "bg-secondary text-secondary-foreground border-border",
  IN_PROGRESS: "bg-primary/10 text-primary border-primary/30",
  RESOLVED: "bg-emerald-600/10 text-emerald-700 border-emerald-600/30",
  CLOSED: "bg-muted text-muted-foreground border-border",
};

export function ComplaintDetailView({ complaintId }: { complaintId: number }) {
  const { data, isLoading, isError } = useQuery<{ complaint: DetailComplaint }>({
    queryKey: ["admin-complaint", complaintId],
    queryFn: async () => {
      const res = await fetch(`/api/admin/complaints/${complaintId}`);
      if (!res.ok) throw new Error("অভিযোগ আনা যায়নি");
      return (await res.json()) as { complaint: DetailComplaint };
    },
  });

  const { data: assigneesData } = useQuery<{ assignees: Assignee[] }>({
    queryKey: ["complaint-assignees"],
    queryFn: async () => {
      const res = await fetch("/api/admin/complaints/assignees");
      if (!res.ok) throw new Error("কর্মকর্তার তালিকা আনা যায়নি");
      return (await res.json()) as { assignees: Assignee[] };
    },
  });
  const assignees = assigneesData?.assignees ?? [];

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden /> অভিযোগ লোড হচ্ছে…
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>অভিযোগটি আনা যায়নি — তালিকা থেকে আবার খুলুন।</AlertDescription>
      </Alert>
    );
  }

  const complaint = data.complaint;

  // Keyed remount: workspace state (notes, selects) re-initialises from the
  // fresh record after every status transition — no state-sync effects.
  return <ComplaintWorkspace key={`${complaint.id}:${complaint.status}`} complaint={complaint} assignees={assignees} />;
}

function ComplaintWorkspace({ complaint, assignees }: { complaint: DetailComplaint; assignees: Assignee[] }) {
  const complaintId = complaint.id;
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [statusChoice, setStatusChoice] = useState<string>("");
  const [statusNote, setStatusNote] = useState("");
  const [assignee, setAssignee] = useState(complaint.assignedToId ? String(complaint.assignedToId) : "none");
  const [adminNotes, setAdminNotes] = useState(complaint.adminNotes ?? "");
  const [resolutionNote, setResolutionNote] = useState(complaint.resolutionNote ?? "");

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-complaint", complaintId] });
    queryClient.invalidateQueries({ queryKey: ["admin-complaints"] });
  };

  const statusMutation = useMutation({
    mutationFn: async ({ status, note }: { status: string; note: string }) => {
      const res = await fetch(`/api/admin/complaints/${complaintId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, note }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "অবস্থা পরিবর্তন করা যায়নি।");
    },
    onSuccess: () => {
      setStatusNote("");
      setStatusChoice("");
      invalidate();
      toast({ title: "অভিযোগের অবস্থা পরিবর্তন হয়েছে এবং ইতিহাসে সংরক্ষিত হয়েছে।" });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const patchMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await fetch(`/api/admin/complaints/${complaintId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "সংরক্ষণ করা যায়নি।");
    },
    onSuccess: () => {
      invalidate();
      toast({ title: "সংরক্ষণ হয়েছে।" });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const nextStatus: ComplaintStatus | null = useMemo(() => {
    const index = COMPLAINT_WORKFLOW.indexOf(complaint.status);
    return index >= 0 && index < COMPLAINT_WORKFLOW.length - 1 ? COMPLAINT_WORKFLOW[index + 1] : null;
  }, [complaint.status]);

  const busy = statusMutation.isPending || patchMutation.isPending;
  const chosenStatus = statusChoice || (nextStatus ?? "");

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Button asChild variant="ghost" size="sm" className="-ml-2 min-h-11 text-muted-foreground">
            <Link href="/admin/complaints">
              <ArrowLeft className="size-4" aria-hidden /> সকল অভিযোগ
            </Link>
          </Button>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 dir="ltr" className="font-mono text-xl font-bold tracking-wider text-primary sm:text-2xl">
              {complaint.trackingId}
            </h1>
            <span className={cn("inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold", STATUS_STYLES[complaint.status])}>
              {COMPLAINT_STATUS_LABELS_BN[complaint.status]}
            </span>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarDays className="size-3.5" aria-hidden /> জমা: {formatBnDateTime(complaint.createdAt)} · সর্বশেষ: {formatBnDateTime(complaint.updatedAt)}
          </p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Submission (immutable) */}
        <section className="space-y-5 lg:col-span-2">
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-lg font-bold text-foreground">অভিযোগের মূল বিবরণ</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                <Lock className="size-3" aria-hidden /> অসম্পাদনযোগ্য প্রমাণ
              </span>
            </div>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted-foreground">অভিযোগকারী</dt>
                <dd className="mt-0.5 font-semibold text-foreground">{complaint.name}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">মোবাইল</dt>
                <dd dir="ltr" className="mt-0.5 font-mono font-semibold text-foreground">{complaint.phone}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">প্রতিষ্ঠান / ব্যবসা</dt>
                <dd className="mt-0.5 font-semibold text-foreground">{complaint.businessName || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">অভিযোগের ধরন</dt>
                <dd className="mt-0.5 font-semibold text-foreground">{complaint.category.nameBn}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">জমার সময়</dt>
                <dd className="mt-0.5 font-semibold text-foreground">{formatBnDateTime(complaint.createdAt)}</dd>
              </div>
            </dl>
            <div className="mt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">বিস্তারিত বিবরণ</h3>
              <p className="mt-2 whitespace-pre-wrap rounded-xl bg-secondary/50 p-4 text-[15px] leading-relaxed text-foreground">
                {complaint.description}
              </p>
            </div>

            {complaint.attachment && (
              <div className="mt-5 rounded-xl border border-border p-4">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <FileText className="size-4" aria-hidden /> অ্যাটাচমেন্ট
                </h3>
                {complaint.attachment.mimeType === "application/pdf" ? (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground">
                      <FileText className="size-5 shrink-0 text-primary" aria-hidden />
                      <span className="truncate">{complaint.attachment.originalName}</span>
                      <span className="shrink-0 text-xs font-normal text-muted-foreground">PDF</span>
                    </span>
                    <div className="flex gap-2">
                      <Button asChild variant="outline" size="sm" className="min-h-11">
                        <a href={complaint.attachment.filePath} target="_blank" rel="noopener noreferrer">
                          দেখুন
                        </a>
                      </Button>
                      <Button asChild variant="outline" size="sm" className="min-h-11">
                        <a href={complaint.attachment.filePath} download aria-label="অ্যাটাচমেন্ট ডাউনলোড করুন">
                          <Download className="size-4" aria-hidden /> ডাউনলোড
                        </a>
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 space-y-3">
                    <a href={complaint.attachment.filePath} target="_blank" rel="noopener noreferrer" className="block">
                        <img
                        src={complaint.attachment.filePath}
                        alt={`অভিযোগের অ্যাটাচমেন্ট — ${complaint.attachment.originalName}`}
                        className="max-h-80 w-auto rounded-lg border border-border object-contain"
                        loading="lazy"
                      />
                    </a>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="truncate font-semibold text-foreground">{complaint.attachment.originalName}</span>
                      <Button asChild variant="outline" size="sm" className="min-h-11">
                        <a href={complaint.attachment.filePath} download aria-label="অ্যাটাচমেন্ট ডাউনলোড করুন">
                          <Download className="size-4" aria-hidden /> ডাউনলোড
                        </a>
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* History timeline */}
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-foreground">
              <History className="size-5 text-primary" aria-hidden /> অবস্থা পরিবর্তনের ইতিহাস
              <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">শুধু সংযোজন — সম্পাদনা বা মুছে ফেলা যায় না</span>
            </h2>
            <ol className="mt-5 space-y-0">
              {[...complaint.statusHistory].reverse().map((entry, index) => (
                <li key={entry.id} className="relative flex gap-4 pb-6 last:pb-0">
                  {index < complaint.statusHistory.length - 1 && (
                    <span className="absolute left-[15px] top-9 h-[calc(100%-2.25rem)] w-0.5 bg-border" aria-hidden />
                  )}
                  <span className="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-primary/50 bg-primary/10 text-primary" aria-hidden>
                    <ScrollText className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1 pt-0.5">
                    <p className="text-sm font-semibold text-foreground">
                      {entry.fromStatus
                        ? `${COMPLAINT_STATUS_LABELS_BN[entry.fromStatus as ComplaintStatus] ?? entry.fromStatus} ${"→"} ${COMPLAINT_STATUS_LABELS_BN[entry.toStatus] ?? entry.toStatus}`
                        : `${COMPLAINT_STATUS_LABELS_BN[entry.toStatus] ?? entry.toStatus} — অভিযোগ গৃহীত হয়েছে`}
                      {index === 0 && (
                        <span className="ml-2 rounded-full bg-gold/15 px-2 py-0.5 text-[11px] font-bold text-gold">সর্বশেষ</span>
                      )}
                    </p>
                    {entry.note && (
                      <p className="mt-1 rounded-lg bg-secondary/60 px-3 py-2 text-sm text-secondary-foreground">{entry.note}</p>
                    )}
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      <span>{formatBnDateTime(entry.createdAt)}</span>
                      {entry.changedBy && (
                        <span>
                          · {entry.changedBy.name} ({ROLE_LABELS_BN[entry.changedBy.role as Role] ?? entry.changedBy.role})
                        </span>
                      )}
                      {!entry.changedBy && <span>· সিস্টেম (জনসমক্ষ থেকে জমা)</span>}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Right rail: workflow, assignment, notes */}
        <section className="space-y-5">
          {/* Workflow */}
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-foreground">
              <BadgeCheck className="size-5 text-primary" aria-hidden /> কর্মপ্রবাহ
            </h2>
            <ol className="mt-4 space-y-2">
              {COMPLAINT_WORKFLOW.map((status, index) => {
                const currentIndex = COMPLAINT_WORKFLOW.indexOf(complaint.status);
                const done = index < currentIndex;
                const current = status === complaint.status;
                return (
                  <li
                    key={status}
                    className={cn(
                      "flex items-center gap-3 rounded-lg border px-3 py-2 text-sm",
                      current ? "border-primary/40 bg-primary/5 font-bold text-foreground" : done ? "border-transparent text-muted-foreground" : "border-transparent text-muted-foreground/70",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                        current ? "bg-primary text-primary-foreground" : done ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground",
                      )}
                      aria-hidden
                    >
                      {toBn(index + 1)}
                    </span>
                    {COMPLAINT_STATUS_LABELS_BN[status]}
                    {current && <span className="ml-auto rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-bold text-gold">বর্তমান</span>}
                    {done && <span className="ml-auto text-primary">✓</span>}
                  </li>
                );
              })}
            </ol>

            <div className="mt-4 space-y-3 border-t border-border pt-4">
              <div className="space-y-1.5">
                <Label htmlFor="status-choice">নতুন অবস্থা</Label>
                <Select value={chosenStatus} onValueChange={setStatusChoice} disabled={busy}>
                  <SelectTrigger id="status-choice" className="w-full bg-white" aria-label="নতুন অবস্থা নির্বাচন করুন">
                    <SelectValue placeholder="অবস্থা নির্বাচন করুন" />
                  </SelectTrigger>
                  <SelectContent>
                    {COMPLAINT_STATUSES.map((s) => (
                      <SelectItem key={s} value={s} disabled={s === complaint.status}>
                        {COMPLAINT_STATUS_LABELS_BN[s]}
                        {s === complaint.status ? " (বর্তমান)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {nextStatus && (
                  <p className="text-xs text-muted-foreground">
                    পরবর্তী ধাপ: <strong className="font-semibold text-foreground">{COMPLAINT_STATUS_LABELS_BN[nextStatus]}</strong>
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="status-note">সংক্ষিপ্ত নোট (ঐচ্ছিক)</Label>
                <Input
                  id="status-note"
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="যেমন: বিষয়টি কমিটিতে উত্থাপন করা হয়েছে"
                  maxLength={1000}
                  className="bg-white"
                  disabled={busy}
                />
              </div>
              <Button
                type="button"
                disabled={busy || !chosenStatus || chosenStatus === complaint.status}
                onClick={() => statusMutation.mutate({ status: chosenStatus, note: statusNote })}
                className="h-11 w-full bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {statusMutation.isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden /> পরিবর্তন হচ্ছে…
                  </>
                ) : (
                  <>
                    <ArrowRight className="size-4" aria-hidden /> অবস্থা পরিবর্তন করুন
                  </>
                )}
              </Button>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {complaint.status === "RESOLVED"
                  ? "সমাধান চূড়ান্ত করতে সমাধানের নোট লিখে অবস্থা «বন্ধ» করুন।"
                  : "প্রতিটি পরিবর্তন ইতিহাসে স্থায়ীভাবে সংরক্ষিত হবে।"}
              </p>
            </div>
          </div>

          {/* Assignment */}
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-foreground">
              <UserRound className="size-5 text-primary" aria-hidden /> দায়িত্ব বণ্টন
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {complaint.assignedTo ? `বর্তমানে দায়িত্বে: ${complaint.assignedTo.name}` : "এখনো কাউকে দায়িত্ব দেওয়া হয়নি।"}
            </p>
            <div className="mt-3 space-y-1.5">
              <Label htmlFor="assignee">দায়িত্বপ্রাপ্ত কর্মকর্তা</Label>
              <Select value={assignee} onValueChange={setAssignee} disabled={busy}>
                <SelectTrigger id="assignee" className="w-full bg-white" aria-label="দায়িত্বপ্রাপ্ত কর্মকর্তা নির্বাচন করুন">
                  <SelectValue placeholder="নির্বাচন করুন" />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  <SelectItem value="none">কেউ নয়</SelectItem>
                  {assignees.map((user) => (
                    <SelectItem key={user.id} value={String(user.id)}>
                      {user.name} — {user.roleLabelBn}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() =>
                patchMutation.mutate({ assignedToId: assignee === "none" ? null : Number(assignee) })
              }
              className="mt-3 h-11 w-full"
            >
              {patchMutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
              দায়িত্ব সংরক্ষণ করুন
            </Button>
          </div>

          {/* Internal notes */}
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-foreground">
              <ShieldAlert className="size-5 text-primary" aria-hidden /> অভ্যন্তরীণ নোট
            </h2>
            <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-1 text-[11px] font-bold text-gold">
              <Lock className="size-3" aria-hidden /> শুধু প্রশাসনের জন্য — জনসমক্ষে দেখা যাবে না
            </p>
            <Textarea
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              rows={4}
              maxLength={5000}
              placeholder="পর্যালোচনার ফলাফল, যোগাযোগের সারসংক্ষেপ ইত্যাদি লিখুন…"
              className="mt-3 resize-y bg-white"
              disabled={busy}
              aria-label="অভ্যন্তরীণ নোট"
            />
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => patchMutation.mutate({ adminNotes })}
              className="mt-3 h-11 w-full"
            >
              {patchMutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
              নোট সংরক্ষণ করুন
            </Button>
          </div>

          {/* Resolution note */}
          <div className="rounded-2xl border border-gold/40 bg-gold/5 p-5 shadow-sm">
            <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-foreground">
              <BadgeCheck className="size-5 text-gold" aria-hidden /> সমাধানের নোট
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              অবস্থা «সমাধান হয়েছে» বা «বন্ধ» করার আগে নিষ্পত্তির সারসংক্ষেপ লিখে রাখুন।
            </p>
            <Textarea
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              rows={4}
              maxLength={5000}
              placeholder="যেমন: উভয় পক্ষের সাথে আলোচনা করে বিরোধ নিষ্পত্তি হয়েছে…"
              className="mt-3 resize-y bg-white"
              disabled={busy}
              aria-label="সমাধানের নোট"
            />
            <Button
              type="button"
              disabled={busy}
              onClick={() => patchMutation.mutate({ resolutionNote })}
              className="mt-3 h-11 w-full bg-gold text-[#241B02] hover:bg-gold/85"
            >
              {patchMutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
              সমাধানের নোট সংরক্ষণ
            </Button>
          </div>

          {complaint.status === "NEW" && (
            <div className="flex items-start gap-2 rounded-2xl border border-gold/40 bg-gold/10 p-4 text-sm leading-relaxed text-foreground">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />
              <span>এই অভিযোগটি এখনো পর্যালোচনাধীন করা হয়নি — দ্রুত পর্যালোচনা করে পরবর্তী ধাপে নিন।</span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
