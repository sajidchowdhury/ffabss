"use client";

/**
 * /admin/homepage — §S5 homepage engine control panel. Lists every homepage
 * section as a dnd-kit sortable card (drag handle + keyboard-accessible move
 * buttons), with instant visibility toggles and a per-section config editor
 * (hero copy/image/CTAs, stats labels, values list, preview settings).
 * Reorder and toggles persist immediately; config saves are validated with
 * the shared Zod schemas (Bengali messages) before PATCHing.
 */
import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  GripVertical,
  HeartHandshake,
  Images,
  Info,
  Loader2,
  Megaphone,
  Network,
  Plus,
  RotateCcw,
  Settings2,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { ImageField } from "@/components/admin/image-field";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { toBn } from "@/lib/bangla";
import { DEFAULT_HERO_TAGLINE } from "@/lib/site-defaults";
import { SECTION_CONFIG_SCHEMAS } from "@/lib/validation";

type SectionRow = {
  id: number;
  key: string;
  titleBn: string;
  isEnabled: boolean;
  sortOrder: number;
  config: Record<string, unknown>;
};

type Config = Record<string, unknown>;

// ─── Config access helpers (defensive, all shapes optional) ────────────────

const cfgStr = (c: Config, k: string, fb = ""): string => (typeof c[k] === "string" ? (c[k] as string) : fb);
const cfgNum = (c: Config, k: string, fb: number): number => (typeof c[k] === "number" ? (c[k] as number) : fb);
const cfgObj = (c: Config, k: string): Config =>
  c[k] && typeof c[k] === "object" && !Array.isArray(c[k]) ? (c[k] as Config) : {};
const cfgArr = (c: Config, k: string): Config[] => (Array.isArray(c[k]) ? (c[k] as Config[]) : []);

const SECTION_ICONS: Record<string, typeof Images> = {
  hero: Images,
  overview: Building2,
  stats: BarChart3,
  mission_vision: HeartHandshake,
  president_message: HeartHandshake,
  gs_message: HeartHandshake,
  committee_preview: Network,
  featured_members: Users,
  notices_preview: Megaphone,
  cta: Sparkles,
};

export function HomepageView() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery<{ sections: SectionRow[] }>({
    queryKey: ["admin-homepage"],
    queryFn: async () => {
      const res = await fetch("/api/admin/homepage");
      if (!res.ok) throw new Error("সেকশনগুলো আনা যায়নি");
      return (await res.json()) as { sections: SectionRow[] };
    },
  });

  // Local order (drag + toggles are optimistic); re-synced from the server
  // whenever the query refetches.
  const [ordered, setOrdered] = useState<SectionRow[]>([]);
  useEffect(() => {
    if (data?.sections) setOrdered(data.sections);
  }, [data]);

  const serverConfigs = useMemo(() => {
    const map: Record<string, Config> = {};
    for (const section of data?.sections ?? []) map[section.key] = section.config;
    return map;
  }, [data]);

  // Per-section config drafts (fall back to the server config when untouched).
  const [drafts, setDrafts] = useState<Record<string, Config>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin-homepage"] });

  const toggleMutation = useMutation({
    mutationFn: async ({ key, isEnabled }: { key: string; isEnabled: boolean }) => {
      const res = await fetch(`/api/admin/homepage/${key}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isEnabled }),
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
    mutationFn: async (keys: string[]) => {
      const res = await fetch("/api/admin/homepage/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: keys }),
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

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = ordered.findIndex((s) => s.key === active.id);
    const to = ordered.findIndex((s) => s.key === over.id);
    if (from < 0 || to < 0) return;
    const next = arrayMove(ordered, from, to);
    setOrdered(next);
    reorderMutation.mutate(next.map((s) => s.key));
  }

  function moveSection(index: number, direction: -1 | 1) {
    const to = index + direction;
    if (to < 0 || to >= ordered.length) return;
    const next = arrayMove(ordered, index, to);
    setOrdered(next);
    reorderMutation.mutate(next.map((s) => s.key));
  }

  function toggleEnabled(section: SectionRow, isEnabled: boolean) {
    setOrdered((prev) => prev.map((s) => (s.key === section.key ? { ...s, isEnabled } : s)));
    toggleMutation.mutate({ key: section.key, isEnabled });
  }

  function draftOf(section: SectionRow): Config {
    return drafts[section.key] ?? serverConfigs[section.key] ?? {};
  }

  function setField(key: string, field: string, value: unknown) {
    setDrafts((prev) => ({
      ...prev,
      [key]: { ...(prev[key] ?? serverConfigs[key] ?? {}), [field]: value },
    }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const rest = { ...prev };
      delete rest[key];
      return rest;
    });
  }

  const dirtyKeys = useMemo(() => {
    const dirty = new Set<string>();
    for (const [key, draft] of Object.entries(drafts)) {
      if (JSON.stringify(draft) !== JSON.stringify(serverConfigs[key] ?? {})) dirty.add(key);
    }
    return dirty;
  }, [drafts, serverConfigs]);

  async function uploadImage(key: string, file: File, apply?: (url: string) => void) {
    setUploadingKey(key);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("folder", "media");
      const res = await fetch("/api/admin/upload", { method: "POST", body: form });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !json.url) throw new Error(json.error ?? "আপলোড করা যায়নি।");
      if (apply) {
        apply(json.url);
      } else {
        setField(key, "imagePath", json.url);
      }
      toast({ title: "ছবি আপলোড হয়েছে", description: "সংরক্ষণ করলে নতুন ছবিটি কার্যকর হবে।" });
    } catch (e) {
      toast({ title: (e as Error).message, variant: "destructive" });
    } finally {
      setUploadingKey(null);
    }
  }

  const saveMutation = useMutation({
    mutationFn: async ({ key, config }: { key: string; config: Config }) => {
      const res = await fetch(`/api/admin/homepage/${key}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "সংরক্ষণ করা যায়নি।");
    },
    onSuccess: (_v, vars) => {
      invalidate();
      setErrors((prev) => {
        const rest = { ...prev };
        delete rest[vars.key];
        return rest;
      });
      toast({ title: "সেকশন সংরক্ষিত হয়েছে", description: "হোমপেজে পরিবর্তনটি সঙ্গে সঙ্গে দেখা যাবে।" });
    },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  function saveSection(section: SectionRow) {
    const draft = draftOf(section);
    const schema = SECTION_CONFIG_SCHEMAS[section.key as keyof typeof SECTION_CONFIG_SCHEMAS];
    const parsed = schema.safeParse(draft);
    if (!parsed.success) {
      setErrors((prev) => ({ ...prev, [section.key]: parsed.error.issues[0]?.message ?? "মান সঠিক নয়।" }));
      toast({ title: "ফর্মে ভুল আছে", description: "লাল চিহ্নিত অংশটি ঠিক করে আবার চেষ্টা করুন।", variant: "destructive" });
      return;
    }
    saveMutation.mutate({ key: section.key, config: parsed.data as Config });
  }

  function resetSection(section: SectionRow) {
    setDrafts((prev) => {
      const rest = { ...prev };
      delete rest[section.key];
      return rest;
    });
    setErrors((prev) => {
      const rest = { ...prev };
      delete rest[section.key];
      return rest;
    });
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden /> হোমপেজ সেকশনগুলো লোড হচ্ছে…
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
        <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">হোমপেজ সেকশন</h1>
        <p className="text-sm text-muted-foreground">
          হোমপেজের প্রতিটি অংশ এখান থেকে নিয়ন্ত্রণ করুন — টেনে ক্রম বদলান, সুইচ দিয়ে দেখান বা লুকান, আর
          কনফিগার করে লেখা/ছবি বদলান। পরিবর্তনগুলো সর্বজনীন হোমপেজে সঙ্গে সঙ্গে প্রযোজ্য হয়।
        </p>
      </header>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={ordered.map((s) => s.key)} strategy={verticalListSortingStrategy}>
          <div className="space-y-3">
            {ordered.map((section, index) => (
              <SortableSectionCard
                key={section.key}
                section={section}
                index={index}
                total={ordered.length}
                dirty={dirtyKeys.has(section.key)}
                error={errors[section.key]}
                saving={saveMutation.isPending && saveMutation.variables?.key === section.key}
                uploadingImage={uploadingKey === section.key}
                reorderPending={reorderMutation.isPending}
                onMove={(dir) => moveSection(index, dir)}
                onToggle={(enabled) => toggleEnabled(section, enabled)}
                onSave={() => saveSection(section)}
                onReset={() => resetSection(section)}
                onUploadImage={(file, apply) => uploadImage(section.key, file, apply)}
              >
                <SectionEditor
                  sectionKey={section.key}
                  config={draftOf(section)}
                  uploadingImage={uploadingKey === section.key}
                  onField={(field, value) => setField(section.key, field, value)}
                  onUploadImage={(file, apply) => uploadImage(section.key, file, apply)}
                />
              </SortableSectionCard>
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}

// ─── Sortable card ─────────────────────────────────────────────────────────

function SortableSectionCard({
  section,
  index,
  total,
  dirty,
  error,
  saving,
  uploadingImage,
  reorderPending,
  children,
  onMove,
  onToggle,
  onSave,
  onReset,
  onUploadImage,
}: {
  section: SectionRow;
  index: number;
  total: number;
  dirty: boolean;
  error?: string;
  saving: boolean;
  uploadingImage: boolean;
  reorderPending: boolean;
  children: React.ReactNode;
  onMove: (dir: -1 | 1) => void;
  onToggle: (enabled: boolean) => void;
  onSave: () => void;
  onReset: () => void;
  onUploadImage: (file: File, apply?: (url: string) => void) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: section.key });
  const Icon = SECTION_ICONS[section.key] ?? Info;

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "rounded-xl border border-border bg-card shadow-sm transition-shadow",
        isDragging && "z-50 shadow-lg ring-2 ring-gold/60",
        !section.isEnabled && "opacity-80",
      )}
    >
      <Collapsible>
        <div className="flex flex-wrap items-center gap-2 p-3 sm:gap-3 sm:p-4">
          <button
            type="button"
            className="touch-none rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            aria-label={`${section.titleBn} — টেনে ক্রম পরিবর্তন করুন`}
            {...attributes}
            {...listeners}
          >
            <GripVertical className="size-5" aria-hidden />
          </button>

          <span
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-lg",
              section.isEnabled ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
            )}
            aria-hidden
          >
            <Icon className="size-5" />
          </span>

          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-foreground">
              {section.titleBn}
              {dirty && <span className="ml-2 inline-block size-1.5 rounded-full bg-gold align-middle" title="অসংরক্ষিত পরিবর্তন আছে" aria-hidden />}
            </p>
            <p className="text-xs text-muted-foreground">
              অবস্থান: {toBn(index + 1)}/{toBn(total)} · {section.isEnabled ? "হোমপেজে দেখা যাচ্ছে" : "লুকানো আছে"}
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
              aria-label={`${section.titleBn} — এক ধাপ উপরে নিন`}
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
              aria-label={`${section.titleBn} — এক ধাপ নিচে নিন`}
            >
              <ChevronDown className="size-4" aria-hidden />
            </Button>

            <Switch
              checked={section.isEnabled}
              onCheckedChange={onToggle}
              aria-label={`${section.titleBn} — ${section.isEnabled ? "লুকান" : "দেখান"}`}
            />

            <CollapsibleTrigger asChild>
              <Button type="button" variant="outline" size="sm" className="gap-1.5">
                <Settings2 className="size-3.5" aria-hidden /> কনফিগার
              </Button>
            </CollapsibleTrigger>
          </div>
        </div>

        <CollapsibleContent>
          <div className="space-y-4 border-t border-border p-4 sm:p-6">
            <SectionEditorFooter
              sectionKey={section.key}
              dirty={dirty}
              error={error}
              saving={saving}
              uploadingImage={uploadingImage}
              onSave={onSave}
              onReset={onReset}
              onUploadImage={onUploadImage}
            />
            {children}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}

// ─── Per-section config editors ────────────────────────────────────────────

function SectionEditor({
  sectionKey,
  config,
  uploadingImage,
  onField,
  onUploadImage,
}: {
  sectionKey: string;
  config: Config;
  uploadingImage: boolean;
  onField: (field: string, value: unknown) => void;
  onUploadImage: (file: File, apply?: (url: string) => void) => void;
}) {
  return (
    <div className="space-y-4">
      {sectionKey === "hero" && <HeroEditor config={config} uploadingImage={uploadingImage} onField={onField} onUploadImage={onUploadImage} />}
      {sectionKey === "overview" && <OverviewEditor config={config} onField={onField} />}
      {sectionKey === "stats" && <StatsEditor config={config} onField={onField} />}
      {sectionKey === "mission_vision" && <ValuesEditor config={config} onField={onField} />}
      {(sectionKey === "president_message" || sectionKey === "gs_message") && (
        <MessageEditor config={config} onField={onField} />
      )}
      {(sectionKey === "committee_preview" || sectionKey === "featured_members" || sectionKey === "notices_preview") && (
        <PreviewEditor config={config} onField={onField} />
      )}
      {sectionKey === "cta" && <CtaEditor config={config} onField={onField} />}
    </div>
  );
}

function HeroEditor({
  config,
  uploadingImage,
  onField,
  onUploadImage,
}: {
  config: Config;
  uploadingImage: boolean;
  onField: (field: string, value: unknown) => void;
  onUploadImage: (file: File, apply?: (url: string) => void) => void;
}) {
  const primary = cfgObj(config, "primaryCta");
  const secondary = cfgObj(config, "secondaryCta");

  const rawSlides = cfgArr(config, "slides");
  const legacyImage = cfgStr(config, "imagePath");
  // A legacy single image seamlessly becomes the first editable slide.
  const slides: Config[] =
    rawSlides.length > 0
      ? rawSlides
      : legacyImage
        ? [{ imagePath: legacyImage, captionBn: "" }]
        : [];

  function setSlide(index: number, patch: Config) {
    onField(
      "slides",
      slides.map((slide, idx) => (idx === index ? { ...slide, ...patch } : slide)),
    );
  }
  function removeSlide(index: number) {
    onField("slides", slides.filter((_, idx) => idx !== index));
  }
  function addSlide() {
    onField("slides", [...slides, { imagePath: "", captionBn: "" }]);
  }

  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor="hero-heading">শিরোনাম</Label>
        <Input id="hero-heading" value={cfgStr(config, "heading")} onChange={(e) => onField("heading", e.target.value)} className="bg-white" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="hero-subheading">সাব-হেডিং</Label>
        <Textarea id="hero-subheading" rows={3} value={cfgStr(config, "subheading")} onChange={(e) => onField("subheading", e.target.value)} className="bg-white" />
      </div>

      <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3 md:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium">হিরো স্লাইডসমূহ — স্বয়ংক্রিয় স্লাইডার</p>
          <span className="text-xs text-muted-foreground">{toBn(slides.length)}/৮ স্লাইড</span>
        </div>
        <p className="text-xs text-muted-foreground">
          প্রতিটি স্লাইডে একটি ছবি ও নিচে স্লোগান কার্ড দেখানো হয়; স্লাইডগুলো স্বয়ংক্রিয়ভাবে ঘুরতে থাকে। স্লোগান খালি রাখলে ডিফল্ট লেখাটি বসবে।
        </p>
        <div className="space-y-3">
          {slides.map((slide, index) => (
            <div key={index} className="rounded-lg border border-border bg-card p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-semibold text-foreground">স্লাইড {toBn(index + 1)}</p>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => removeSlide(index)}
                  aria-label={`স্লাইড ${toBn(index + 1)} মুছে ফেলুন`}
                >
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              </div>
              <ImageField
                id={`hero-slide-image-${index}`}
                value={cfgStr(slide, "imagePath")}
                busy={uploadingImage}
                invalid={false}
                onPick={(file) => onUploadImage(file, (url) => setSlide(index, { imagePath: url }))}
                onClear={() => setSlide(index, { imagePath: "" })}
              />
              <div className="mt-3 space-y-1.5">
                <Label htmlFor={`hero-slide-caption-${index}`}>স্লোগান</Label>
                <Input
                  id={`hero-slide-caption-${index}`}
                  value={cfgStr(slide, "captionBn")}
                  placeholder={DEFAULT_HERO_TAGLINE}
                  onChange={(e) => setSlide(index, { captionBn: e.target.value })}
                  className="bg-white"
                />
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={slides.length >= 8} onClick={addSlide}>
            <Plus className="size-3.5" aria-hidden /> স্লাইড যোগ করুন
          </Button>
          {slides.length >= 8 && <p className="text-xs text-muted-foreground">সর্বোচ্চ ৮টি স্লাইড রাখা যাবে।</p>}
        </div>
      </div>

      <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3">
        <p className="text-sm font-medium">প্রধান বাটন</p>
        <div className="space-y-1.5">
          <Label htmlFor="hero-primary-label">লেখা</Label>
          <Input
            id="hero-primary-label"
            value={cfgStr(primary, "label")}
            onChange={(e) => onField("primaryCta", { ...primary, label: e.target.value })}
            className="bg-white"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="hero-primary-href">লিংক (যেমন: /about)</Label>
          <Input
            id="hero-primary-href"
            dir="ltr"
            value={cfgStr(primary, "href")}
            onChange={(e) => onField("primaryCta", { ...primary, href: e.target.value })}
            className="bg-white"
          />
        </div>
      </div>

      <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3">
        <p className="text-sm font-medium">দ্বিতীয় বাটন</p>
        <div className="space-y-1.5">
          <Label htmlFor="hero-secondary-label">লেখা</Label>
          <Input
            id="hero-secondary-label"
            value={cfgStr(secondary, "label")}
            onChange={(e) => onField("secondaryCta", { ...secondary, label: e.target.value })}
            className="bg-white"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="hero-secondary-href">লিংক (যেমন: /members)</Label>
          <Input
            id="hero-secondary-href"
            dir="ltr"
            value={cfgStr(secondary, "href")}
            onChange={(e) => onField("secondaryCta", { ...secondary, href: e.target.value })}
            className="bg-white"
          />
        </div>
      </div>
    </div>
  );
}

function OverviewEditor({ config, onField }: { config: Config; onField: (field: string, value: unknown) => void }) {
  return (
    <div className="grid gap-5">
      <div className="space-y-1.5">
        <Label htmlFor="overview-heading">শিরোনাম</Label>
        <Input id="overview-heading" value={cfgStr(config, "heading")} onChange={(e) => onField("heading", e.target.value)} className="bg-white" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="overview-text">পরিচিতির লেখা</Label>
        <Textarea id="overview-text" rows={4} value={cfgStr(config, "text")} onChange={(e) => onField("text", e.target.value)} className="bg-white" />
        <p className="text-xs text-muted-foreground">
          প্রতিষ্ঠাকাল, ঠিকানা ও সদস্য সংখ্যা সেটিংস ও ডাটাবেস থেকে স্বয়ংক্রিয়ভাবে যুক্ত হয়।
        </p>
      </div>
    </div>
  );
}

function StatsEditor({ config, onField }: { config: Config; onField: (field: string, value: unknown) => void }) {
  const items = cfgArr(config, "items");
  function setItemLabel(index: number, labelBn: string) {
    onField(
      "items",
      items.map((item, idx) => (idx === index ? { ...item, labelBn } : item)),
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        প্রতিটি সংখ্যা ডাটাবেস/সেটিংস থেকে সরাসরি আসে — শুধু লেখাটি বদলানো যায়।
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        {items.map((item, index) => (
          <div key={typeof item.key === "string" ? item.key : index} className="space-y-1.5 rounded-lg border border-border bg-muted/30 p-3">
            <div className="space-y-1.5">
              <Label htmlFor={`stat-label-${index}`}>লেখা</Label>
              <Input
                id={`stat-label-${index}`}
                value={cfgStr(item, "labelBn")}
                onChange={(e) => setItemLabel(index, e.target.value)}
                className="bg-white"
              />
            </div>
            <p className="text-xs text-muted-foreground" dir="ltr">
              সোর্স: {cfgStr(item, "source", "—")}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function ValuesEditor({ config, onField }: { config: Config; onField: (field: string, value: unknown) => void }) {
  const items = cfgArr(config, "items");
  function setItem(index: number, patch: Partial<{ title: string; description: string }>) {
    onField(
      "items",
      items.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    );
  }
  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {items.map((item, index) => (
          <div key={index} className="grid gap-3 rounded-lg border border-border bg-muted/30 p-3 md:grid-cols-[1fr_2fr_auto]">
            <div className="space-y-1.5">
              <Label htmlFor={`value-title-${index}`}>শিরোনাম</Label>
              <Input
                id={`value-title-${index}`}
                value={cfgStr(item, "title")}
                onChange={(e) => setItem(index, { title: e.target.value })}
                className="bg-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`value-desc-${index}`}>বর্ণনা</Label>
              <Textarea
                id={`value-desc-${index}`}
                rows={2}
                value={cfgStr(item, "description")}
                onChange={(e) => setItem(index, { description: e.target.value })}
                className="bg-white"
              />
            </div>
            <div className="flex items-end">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                disabled={items.length <= 1}
                onClick={() => onField("items", items.filter((_, idx) => idx !== index))}
                aria-label={`মূল্যবোধ ${toBn(index + 1)} মুছে ফেলুন`}
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
            </div>
          </div>
        ))}
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-1.5"
        disabled={items.length >= 8}
        onClick={() => onField("items", [...items, { title: "", description: "" }])}
      >
        <Plus className="size-3.5" aria-hidden /> মূল্যবোধ যোগ করুন
      </Button>
      {items.length >= 8 && <p className="text-xs text-muted-foreground">সর্বোচ্চ ৮টি মূল্যবোধ রাখা যাবে।</p>}
    </div>
  );
}

function MessageEditor({ config, onField }: { config: Config; onField: (field: string, value: unknown) => void }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor="message-heading">শিরোনাম</Label>
      <Input id="message-heading" value={cfgStr(config, "heading")} onChange={(e) => onField("heading", e.target.value)} className="bg-white" />
    </div>
  );
}

function PreviewEditor({ config, onField }: { config: Config; onField: (field: string, value: unknown) => void }) {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor="preview-heading">শিরোনাম</Label>
        <Input id="preview-heading" value={cfgStr(config, "heading")} onChange={(e) => onField("heading", e.target.value)} className="bg-white" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="preview-limit">সর্বোচ্চ কতটি দেখানো হবে (১–১২)</Label>
        <Input
          id="preview-limit"
          type="number"
          min={1}
          max={12}
          dir="ltr"
          value={String(cfgNum(config, "limit", 4))}
          onChange={(e) => onField("limit", Number(e.target.value))}
          className="bg-white"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="preview-viewall-label">&quot;সব দেখুন&quot; বাটনের লেখা</Label>
        <Input id="preview-viewall-label" value={cfgStr(config, "viewAllLabel")} onChange={(e) => onField("viewAllLabel", e.target.value)} className="bg-white" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="preview-viewall-href">&quot;সব দেখুন&quot; লিংক (যেমন: /members)</Label>
        <Input id="preview-viewall-href" dir="ltr" value={cfgStr(config, "viewAllHref")} onChange={(e) => onField("viewAllHref", e.target.value)} className="bg-white" />
      </div>
    </div>
  );
}

function CtaEditor({ config, onField }: { config: Config; onField: (field: string, value: unknown) => void }) {
  const primary = cfgObj(config, "primaryCta");
  const secondary = cfgObj(config, "secondaryCta");
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div className="space-y-1.5 md:col-span-2">
        <Label htmlFor="cta-heading">শিরোনাম</Label>
        <Input id="cta-heading" value={cfgStr(config, "heading")} onChange={(e) => onField("heading", e.target.value)} className="bg-white" />
      </div>
      <div className="space-y-1.5 md:col-span-2">
        <Label htmlFor="cta-text">লেখা</Label>
        <Textarea id="cta-text" rows={3} value={cfgStr(config, "text")} onChange={(e) => onField("text", e.target.value)} className="bg-white" />
      </div>

      <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3">
        <p className="text-sm font-medium">প্রধান বাটন</p>
        <div className="space-y-1.5">
          <Label htmlFor="cta-primary-label">লেখা</Label>
          <Input
            id="cta-primary-label"
            value={cfgStr(primary, "label")}
            onChange={(e) => onField("primaryCta", { ...primary, label: e.target.value })}
            className="bg-white"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cta-primary-href">লিংক (যেমন: /notices)</Label>
          <Input
            id="cta-primary-href"
            dir="ltr"
            value={cfgStr(primary, "href")}
            onChange={(e) => onField("primaryCta", { ...primary, href: e.target.value })}
            className="bg-white"
          />
        </div>
      </div>

      <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3">
        <p className="text-sm font-medium">দ্বিতীয় বাটন</p>
        <div className="space-y-1.5">
          <Label htmlFor="cta-secondary-label">লেখা</Label>
          <Input
            id="cta-secondary-label"
            value={cfgStr(secondary, "label")}
            onChange={(e) => onField("secondaryCta", { ...secondary, label: e.target.value })}
            className="bg-white"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cta-secondary-href">লিংক (যেমন: /committee)</Label>
          <Input
            id="cta-secondary-href"
            dir="ltr"
            value={cfgStr(secondary, "href")}
            onChange={(e) => onField("secondaryCta", { ...secondary, href: e.target.value })}
            className="bg-white"
          />
        </div>
      </div>
    </div>
  );
}

function SectionEditorFooter({
  dirty,
  error,
  saving,
  uploadingImage,
  onSave,
  onReset,
}: {
  sectionKey: string;
  dirty: boolean;
  error?: string;
  saving: boolean;
  uploadingImage: boolean;
  onSave: () => void;
  onReset: () => void;
  onUploadImage: (file: File) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
      {error ? (
        <p className="text-sm font-medium text-destructive">{error}</p>
      ) : dirty ? (
        <span className="flex items-center gap-1.5 text-sm text-gold">
          <span className="size-1.5 rounded-full bg-gold" aria-hidden /> অসংরক্ষিত পরিবর্তন আছে
        </span>
      ) : (
        <span className="flex items-center gap-1 text-sm text-emerald-700">
          <CheckCircle2 className="size-3.5" aria-hidden /> সব পরিবর্তন সংরক্ষিত
        </span>
      )}
      <div className="flex items-center gap-2">
        <Button type="button" variant="ghost" size="sm" disabled={!dirty || saving} onClick={onReset}>
          <RotateCcw className="size-3.5" aria-hidden /> রিসেট
        </Button>
        <Button
          type="button"
          onClick={onSave}
          disabled={!dirty || saving || uploadingImage}
          className="bg-primary text-primary-foreground hover:bg-primary/90"
        >
          {(saving || uploadingImage) && <Loader2 className="size-3.5 animate-spin" aria-hidden />} সংরক্ষণ করুন
        </Button>
      </div>
    </div>
  );
}
