"use client";

/**
 * /admin/homepage/messages — §S6 president & general secretary message
 * editor. Each position has its own card (photo, name, designation, short +
 * full message, active toggle). Saving upserts the position server-side;
 * activating a message hides any previously active one for that position.
 */
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, HeartHandshake, Loader2, RotateCcw } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ImageField } from "@/components/admin/image-field";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { LEADER_POSITION_LABELS_BN, leaderMessageSaveSchema, type LeaderPosition } from "@/lib/validation";

type MessageDraft = {
  position: LeaderPosition;
  name: string;
  photoPath: string;
  shortMessage: string;
  fullMessage: string;
  isActive: boolean;
};

type MessagesPayload = { messages: Record<string, MessageDraft | null> };

const EMPTY: Record<LeaderPosition, MessageDraft> = {
  PRESIDENT: { position: "PRESIDENT", name: "", photoPath: "", shortMessage: "", fullMessage: "", isActive: false },
  GENERAL_SECRETARY: { position: "GENERAL_SECRETARY", name: "", photoPath: "", shortMessage: "", fullMessage: "", isActive: false },
};

export function MessagesView() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery<MessagesPayload>({
    queryKey: ["admin-leader-messages"],
    queryFn: async () => {
      const res = await fetch("/api/admin/homepage/messages");
      if (!res.ok) throw new Error("বাণীর তথ্য আনা যায়নি");
      return (await res.json()) as MessagesPayload;
    },
  });

  const [drafts, setDrafts] = useState<Record<string, MessageDraft>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  function draftOf(position: LeaderPosition): MessageDraft {
    return drafts[position] ?? data?.messages?.[position] ?? EMPTY[position];
  }

  function setField(position: LeaderPosition, field: keyof MessageDraft, value: string | boolean) {
    setDrafts((prev) => ({
      ...prev,
      [position]: { ...(prev[position] ?? data?.messages?.[position] ?? EMPTY[position]), [field]: value },
    }));
    setErrors((prev) => {
      if (!prev[position]) return prev;
      const rest = { ...prev };
      delete rest[position];
      return rest;
    });
  }

  const dirtyKeys = useMemo(() => {
    const dirty = new Set<string>();
    if (!data) return dirty;
    for (const position of ["PRESIDENT", "GENERAL_SECRETARY"] as LeaderPosition[]) {
      const current = JSON.stringify(data.messages?.[position] ?? EMPTY[position]);
      const draft = drafts[position];
      if (draft && JSON.stringify(draft) !== current) dirty.add(position);
    }
    return dirty;
  }, [drafts, data]);

  const saveMutation = useMutation({
    mutationFn: async (payload: MessageDraft) => {
      const res = await fetch("/api/admin/homepage/messages", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "সংরক্ষণ করা যায়নি।");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-leader-messages"] });
      toast({ title: "বাণী সংরক্ষিত হয়েছে", description: "সক্রিয় থাকলে হোমপেজে সঙ্গে সঙ্গে দেখা যাবে।" });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  async function uploadPhoto(position: LeaderPosition, file: File) {
    setUploadingKey(position);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("folder", "media");
      const res = await fetch("/api/admin/upload", { method: "POST", body: form });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !json.url) throw new Error(json.error ?? "আপলোড করা যায়নি।");
      setField(position, "photoPath", json.url);
      toast({ title: "ছবি আপলোড হয়েছে", description: "সংরক্ষণ করলে নতুন ছবিটি কার্যকর হবে।" });
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    } finally {
      setUploadingKey(null);
    }
  }

  function save(position: LeaderPosition) {
    const payload = draftOf(position);
    const parsed = leaderMessageSaveSchema.safeParse(payload);
    if (!parsed.success) {
      setErrors((prev) => ({ ...prev, [position]: parsed.error.issues[0]?.message ?? "মান সঠিক নয়।" }));
      toast({ title: "ফর্মে ভুল আছে", description: "লাল চিহ্নিত অংশটি ঠিক করে আবার চেষ্টা করুন।", variant: "destructive" });
      return;
    }
    saveMutation.mutate(parsed.data as MessageDraft);
  }

  function reset(position: LeaderPosition) {
    setDrafts((prev) => {
      const rest = { ...prev };
      delete rest[position];
      return rest;
    });
    setErrors((prev) => {
      const rest = { ...prev };
      delete rest[position];
      return rest;
    });
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden /> বাণীর তথ্য লোড হচ্ছে…
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>বাণীর তথ্য আনা যায়নি — পৃষ্ঠাটি রিফ্রেশ করে আবার চেষ্টা করুন।</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">সভাপতি ও সম্পাদকের বাণী</h1>
        <p className="text-sm text-muted-foreground">
          হোমপেজে প্রদর্শিত সভাপতি ও সাধারণ সম্পাদকের বাণী এখানে লিখুন। সংক্ষিপ্ত অংশটি কার্ডে দেখা যায়, পূর্ণ
          বাণীটি &quot;পুরো বাণী পড়ুন&quot; উইন্ডোতে। প্রতিটি পদে একবারে একটি সক্রিয় বাণী থাকে।
        </p>
      </header>

      <div className="space-y-6">
        {(["PRESIDENT", "GENERAL_SECRETARY"] as LeaderPosition[]).map((position) => {
          const draft = draftOf(position);
          const dirty = dirtyKeys.has(position);
          const error = errors[position];
          const saving = saveMutation.isPending && saveMutation.variables?.position === position;
          return (
            <MessageEditorCard
              key={position}
              position={position}
              draft={draft}
              dirty={dirty}
              error={error}
              saving={saving}
              uploadingPhoto={uploadingKey === position}
              onField={(field, value) => setField(position, field, value)}
              onUploadPhoto={(file) => uploadPhoto(position, file)}
              onSave={() => save(position)}
              onReset={() => reset(position)}
            />
          );
        })}
      </div>
    </div>
  );
}

function MessageEditorCard({
  position,
  draft,
  dirty,
  error,
  saving,
  uploadingPhoto,
  onField,
  onUploadPhoto,
  onSave,
  onReset,
}: {
  position: LeaderPosition;
  draft: MessageDraft;
  dirty: boolean;
  error?: string;
  saving: boolean;
  uploadingPhoto: boolean;
  onField: (field: keyof MessageDraft, value: string | boolean) => void;
  onUploadPhoto: (file: File) => void;
  onSave: () => void;
  onReset: () => void;
}) {
  const Icon = position === "PRESIDENT" ? HeartHandshake : BadgeCheck;
  return (
    <section className="rounded-xl border border-border bg-card shadow-sm">
      <div className="flex flex-wrap items-center gap-3 border-b border-border p-4 sm:p-5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-heading text-lg font-bold text-foreground">{LEADER_POSITION_LABELS_BN[position]}</h2>
          <p className="text-xs text-muted-foreground">
            {draft.isActive ? "সক্রিয় — হোমপেজে দেখা যাচ্ছে" : "নিষ্ক্রিয় — হোমপেজে দেখা যাবে না"}
          </p>
        </div>
        <Switch
          checked={draft.isActive}
          onCheckedChange={(v) => onField("isActive", v)}
          aria-label={`${LEADER_POSITION_LABELS_BN[position]} — ${draft.isActive ? "নিষ্ক্রিয় করুন" : "সক্রিয় করুন"}`}
        />
      </div>

      <div className="grid gap-5 p-4 sm:p-6 md:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`name-${position}`}>বাণীদাতার নাম</Label>
          <Input
            id={`name-${position}`}
            value={draft.name}
            onChange={(e) => onField("name", e.target.value)}
            className="bg-white"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`photo-${position}`}>ছবি (ঐচ্ছিক)</Label>
          <ImageField
            id={`photo-${position}`}
            value={draft.photoPath}
            busy={uploadingPhoto}
            invalid={false}
            onPick={onUploadPhoto}
            onClear={() => onField("photoPath", "")}
          />
        </div>

        <div className="space-y-1.5 md:col-span-1">
          <Label htmlFor={`short-${position}`}>সংক্ষিপ্ত বাণী</Label>
          <Textarea
            id={`short-${position}`}
            rows={4}
            value={draft.shortMessage}
            placeholder="হোমপেজ কার্ডে দেখানোর জন্য সংক্ষিপ্ত অংশ (সর্বোচ্চ ৪০০ অক্ষর)"
            onChange={(e) => onField("shortMessage", e.target.value)}
            className="bg-white"
          />
          <p className="text-xs text-muted-foreground">খালি রাখলে পূর্ণ বাণীর প্রথম অংশ দেখানো হবে।</p>
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <Label htmlFor={`full-${position}`}>পূর্ণ বাণী</Label>
          <Textarea
            id={`full-${position}`}
            rows={7}
            value={draft.fullMessage}
            placeholder="&quot;পুরো বাণী পড়ুন&quot; উইন্ডোতে দেখানোর জন্য সম্পূর্ণ লেখা"
            onChange={(e) => onField("fullMessage", e.target.value)}
            className={cn("bg-white", error && "border-destructive focus-visible:ring-destructive")}
            aria-invalid={!!error}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 md:col-span-2">
          {error ? (
            <p className="text-sm font-medium text-destructive">{error}</p>
          ) : dirty ? (
            <span className="flex items-center gap-1.5 text-sm text-gold">
              <span className="size-1.5 rounded-full bg-gold" aria-hidden /> অসংরক্ষিত পরিবর্তন আছে
            </span>
          ) : (
            <span className="text-sm text-muted-foreground">&nbsp;</span>
          )}
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" disabled={!dirty || saving} onClick={onReset}>
              <RotateCcw className="size-3.5" aria-hidden /> রিসেট
            </Button>
            <Button
              type="button"
              onClick={onSave}
              disabled={!dirty || saving}
              className="bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {saving && <Loader2 className="size-3.5 animate-spin" aria-hidden />} সংরক্ষণ করুন
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
