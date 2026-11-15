"use client";

/**
 * /admin/settings — §S4 tabbed forms: সাধারণ / যোগাযোগ / সোশ্যাল / SEO /
 * ব্র্যান্ডিং. Each tab saves independently; values are validated client-side
 * with the shared Zod schema (Bengali messages) and again on the server.
 * Image fields upload through /api/admin/upload and store the returned URL.
 */
import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ImagePlus, Loader2, RotateCcw, Search, Share2, Landmark, Palette, Phone, Trash2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { settingsPatchSchema } from "@/lib/validation";

type SettingRow = {
  key: string;
  value: string;
  type: string;
  labelBn: string;
  sortOrder: number;
};

type GroupsData = Record<string, SettingRow[]>;

const GROUP_IDS = ["general", "contact", "social", "seo", "branding"] as const;

const GROUP_META: { id: (typeof GROUP_IDS)[number]; label: string; icon: typeof Landmark; description: string }[] = [
  { id: "general", label: "সাধারণ", icon: Landmark, description: "সমিতির নাম, ট্যাগলাইন, প্রতিষ্ঠাকাল ও ঠিকানা।" },
  { id: "contact", label: "যোগাযোগ", icon: Phone, description: "ফোন, হোয়াটসঅ্যাপ ও ইমেইল — ফুটার ও যোগাযোগ অংশে দেখা যাবে।" },
  { id: "social", label: "সোশ্যাল", icon: Share2, description: "ফেসবুক, ইউটিউব ও হোয়াটসঅ্যাপ লিংক।" },
  { id: "seo", label: "SEO", icon: Search, description: "গুগল/ফেসবুকে সাইটের শিরোনাম, বিবরণ ও প্রিভিউ ছবি।" },
  { id: "branding", label: "ব্র্যান্ডিং", icon: Palette, description: "লোগো ও ফুটারের নিচের টেক্সট।" },
];

/** Image-type setting keys and the upload folder each one uses. */
const IMAGE_FOLDER_BY_KEY: Record<string, string> = {
  logo_path: "logos",
  og_image: "media",
};

function initialValues(rows: SettingRow[] | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  for (const row of rows ?? []) result[row.key] = row.value;
  return result;
}

export function SettingsView() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery<GroupsData>({
    queryKey: ["admin-settings"],
    queryFn: async () => {
      const results = await Promise.all(
        GROUP_IDS.map(async (group) => {
          const res = await fetch(`/api/admin/settings/${group}`);
          if (!res.ok) throw new Error("সেটিংস আনা যায়নি");
          const json = (await res.json()) as { settings: SettingRow[] };
          return [group, json.settings] as const;
        }),
      );
      return Object.fromEntries(results);
    },
  });

  // Unsaved drafts, kept while switching tabs so no edit is lost.
  const [drafts, setDrafts] = useState<Record<string, Record<string, string>>>({});
  const [errors, setErrors] = useState<Record<string, Record<string, string>>>({});
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  const dirtyGroups = useMemo(() => {
    if (!data) return new Set<string>();
    const dirty = new Set<string>();
    for (const group of GROUP_IDS) {
      const base = initialValues(data[group]);
      const draft = drafts[group];
      if (draft && Object.keys(draft).some((key) => draft[key] !== base[key])) dirty.add(group);
    }
    return dirty;
  }, [data, drafts]);

  function setValue(group: string, key: string, value: string) {
    setDrafts((prev) => ({ ...prev, [group]: { ...(prev[group] ?? {}), [key]: value } }));
    setErrors((prev) => {
      if (!prev[group]?.[key]) return prev;
      const groupErrors = { ...prev[group] };
      delete groupErrors[key];
      return { ...prev, [group]: groupErrors };
    });
  }

  function valueOf(group: string, row: SettingRow): string {
    const draft = drafts[group];
    return draft && row.key in draft ? draft[row.key] : row.value;
  }

  const saveMutation = useMutation({
    mutationFn: async ({ group, values }: { group: string; values: Record<string, string> }) => {
      const res = await fetch(`/api/admin/settings/${group}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ values }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "সংরক্ষণ করা যায়নি।");
      return json;
    },
    onSuccess: (_v, vars) => {
      queryClient.invalidateQueries({ queryKey: ["admin-settings"] });
      setErrors((prev) => ({ ...prev, [vars.group]: {} }));
      toast({ title: "সেটিংস সংরক্ষিত হয়েছে", description: "পরিবর্তনগুলো ওয়েবসাইটে সঙ্গে সঙ্গে দেখা যাবে।" });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  function saveGroup(group: string) {
    if (!data) return;
    const values = { ...initialValues(data[group]), ...(drafts[group] ?? {}) };
    const parsed = settingsPatchSchema.safeParse({ values });
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[1];
        if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      setErrors((prev) => ({ ...prev, [group]: fieldErrors }));
      toast({ title: "ফর্মে ভুল আছে", description: "লাল চিহ্নিত ঘরগুলো ঠিক করে আবার চেষ্টা করুন।", variant: "destructive" });
      return;
    }
    setErrors((prev) => ({ ...prev, [group]: {} }));
    saveMutation.mutate({ group, values });
  }

  async function uploadImage(group: string, key: string, file: File) {
    setUploadingKey(key);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("folder", IMAGE_FOLDER_BY_KEY[key] ?? "media");
      const res = await fetch("/api/admin/upload", { method: "POST", body: form });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "আপলোড করা যায়নি।");
      setValue(group, key, json.url);
      toast({ title: "ছবি আপলোড হয়েছে", description: "সংরক্ষণ করলে নতুন ছবিটি কার্যকর হবে।" });
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    } finally {
      setUploadingKey(null);
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden /> সেটিংস লোড হচ্ছে…
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert variant="destructive">
        <AlertDescription>সেটিংস আনা যায়নি — পৃষ্ঠাটি রিফ্রেশ করে আবার চেষ্টা করুন।</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">সেটিংস</h1>
        <p className="text-sm text-muted-foreground">
          সমিতির নাম, যোগাযোগ, সোশ্যাল লিংক, SEO ও ব্র্যান্ডিং — সব কিছু এখান থেকে নিয়ন্ত্রণ করুন।
        </p>
      </header>

      <Tabs defaultValue="general" className="space-y-4">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-muted/60 p-1">
          {GROUP_META.map((meta) => {
            const dirty = dirtyGroups.has(meta.id);
            return (
              <TabsTrigger
                key={meta.id}
                value={meta.id}
                className="gap-1.5 px-3 py-2 data-[state=active]:bg-background data-[state=active]:text-primary"
              >
                <meta.icon className="size-4" aria-hidden />
                {meta.label}
                {dirty && <span className="size-1.5 rounded-full bg-gold" title="অসংরক্ষিত পরিবর্তন আছে" aria-hidden />}
              </TabsTrigger>
            );
          })}
        </TabsList>

        {GROUP_META.map((meta) => {
          const rows = data[meta.id] ?? [];
          return (
            <TabsContent key={meta.id} value={meta.id} className="space-y-4">
              <p className="text-sm text-muted-foreground">{meta.description}</p>
              <div className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6">
                <div className="grid gap-5 md:grid-cols-2">
                  {rows.map((row) => {
                    const fieldError = errors[meta.id]?.[row.key];
                    const isImage = row.type === "image" || IMAGE_FOLDER_BY_KEY[row.key];
                    return (
                      <div
                        key={row.key}
                        className={cn(
                          "space-y-1.5",
                          row.type === "textarea" && "md:col-span-2",
                          isImage && "md:col-span-1",
                        )}
                      >
                        <Label htmlFor={`set-${row.key}`}>{row.labelBn}</Label>

                        {row.type === "textarea" && !isImage ? (
                          <Textarea
                            id={`set-${row.key}`}
                            rows={3}
                            value={valueOf(meta.id, row)}
                            onChange={(e) => setValue(meta.id, row.key, e.target.value)}
                            className={cn("bg-white", fieldError && "border-destructive focus-visible:ring-destructive")}
                            aria-invalid={!!fieldError}
                          />
                        ) : isImage ? (
                          <ImageField
                            id={`set-${row.key}`}
                            value={valueOf(meta.id, row)}
                            busy={uploadingKey === row.key}
                            invalid={!!fieldError}
                            onPick={(file) => uploadImage(meta.id, row.key, file)}
                            onClear={() => setValue(meta.id, row.key, "")}
                          />
                        ) : (
                          <Input
                            id={`set-${row.key}`}
                            value={valueOf(meta.id, row)}
                            onChange={(e) => setValue(meta.id, row.key, e.target.value)}
                            className={cn("bg-white", fieldError && "border-destructive focus-visible:ring-destructive")}
                            aria-invalid={!!fieldError}
                            dir={/(_en|_url|email|short_name)/.test(row.key) ? "ltr" : undefined}
                          />
                        )}

                        {fieldError && <p className="text-xs font-medium text-destructive">{fieldError}</p>}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-6 flex items-center justify-end gap-3 border-t border-border pt-4">
                  {saveMutation.isSuccess && !dirtyGroups.has(meta.id) && saveMutation.variables?.group === meta.id && (
                    <span className="flex items-center gap-1 text-xs text-emerald-700">
                      <CheckCircle2 className="size-3.5" aria-hidden /> সংরক্ষিত
                    </span>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={!dirtyGroups.has(meta.id)}
                    onClick={() => {
                      setDrafts((prev) => ({ ...prev, [meta.id]: initialValues(data[meta.id]) }));
                      setErrors((prev) => ({ ...prev, [meta.id]: {} }));
                    }}
                  >
                    <RotateCcw className="size-3.5" aria-hidden /> রিসেট
                  </Button>
                  <Button
                    type="button"
                    onClick={() => saveGroup(meta.id)}
                    disabled={saveMutation.isPending}
                    className="bg-primary hover:bg-primary/90 text-primary-foreground"
                  >
                    {saveMutation.isPending && saveMutation.variables?.group === meta.id ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
                  </Button>
                </div>
              </div>
            </TabsContent>
          );
        })}
      </Tabs>

      <p className="text-xs text-muted-foreground">
        পরিবর্তনগুলো সংরক্ষণের সঙ্গে সঙ্গে সর্বজনীন পাতায় প্রযোজ্য হয় — আলাদা করে কিছু করতে হবে না।
      </p>
    </div>
  );
}

// ─── Image field with upload + preview ─────────────────────────────────────

function ImageField({
  id,
  value,
  busy,
  invalid,
  onPick,
  onClear,
}: {
  id: string;
  value: string;
  busy: boolean;
  invalid: boolean;
  onPick: (file: File) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="flex items-start gap-4 rounded-lg border border-border bg-muted/30 p-3">
      <span className="relative size-20 shrink-0 overflow-hidden rounded-lg border border-border bg-white">
        {value ? (
          <Image src={value} alt="নির্বাচিত ছবি" fill sizes="80px" className="object-contain" unoptimized={value.startsWith("/uploads/")} />
        ) : (
          <span className="flex h-full items-center justify-center text-muted-foreground/40">
            <ImagePlus className="size-6" aria-hidden />
          </span>
        )}
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          aria-label="ছবি আপলোড করুন"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onPick(file);
            e.target.value = "";
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()} disabled={busy}>
            {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <ImagePlus className="size-3.5" aria-hidden />}
            {busy ? "আপলোড হচ্ছে…" : "আপলোড করুন"}
          </Button>
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={onClear}
            >
              <Trash2 className="size-3.5" aria-hidden /> সরান
            </Button>
          )}
        </div>
        <p className={cn("truncate text-xs text-muted-foreground", invalid && "text-destructive")}>
          {value || "সর্বোচ্চ ২ মেগাবাইট — JPG, PNG বা WebP"}
        </p>
      </div>
    </div>
  );
}
