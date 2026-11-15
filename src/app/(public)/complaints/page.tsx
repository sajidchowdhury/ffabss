/**
 * /complaints — §S12-a public complaint & support center.
 * Bengali submission form with optional attachment; success screen shows a
 * prominent tracking ID with copy button. Identity data is stored privately
 * and never publicly listable (§6.2/§9).
 */
import { db } from "@/lib/db";
import { ComplaintForm } from "@/components/site/complaint-form";
import { PageHero } from "@/components/site/page-hero";
import { Reveal } from "@/components/site/reveal";
import { Clock, FileCheck2, Hash, ListChecks, ShieldCheck } from "lucide-react";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return buildPageMetadata({
    path: "/complaints",
    title: "অভিযোগ ও সহযোগিতা",
    description:
      "ফল আড়তদার ব্যবসায়ী সমবায় সমিতিতে অভিযোগ জানান — গোপনীয়তা নিশ্চিত করে ট্র্যাকিং আইডিসহ স্বচ্ছ সমাধান প্রক্রিয়া।",
  });
}

const TRUST_POINTS = [
  {
    icon: ShieldCheck,
    title: "গোপনীয়তা নিশ্চিত",
    description: "আপনার নাম ও তথ্য শুধুমাত্র অভিযোগ নিষ্পত্তির দায়িত্বে নিয়োজিত কর্মকর্তা দেখবেন — জনসমক্ষে প্রকাশ নয়।",
  },
  {
    icon: Hash,
    title: "ট্র্যাকিং আইডি",
    description: "প্রতিটি অভিযোগ পাওয়ার সাথে সাথে একটি স্বতন্ত্র ট্র্যাকিং আইডি — যেকোনো সময় অগ্রগতি যাচাই করুন।",
  },
  {
    icon: ListChecks,
    title: "স্বচ্ছ অগ্রগতি",
    description: "নতুন → পর্যালোচনাধীন → ব্যবস্থা গ্রহণ → সমাধান → বন্ধ — প্রতিটি ধাপের সময়রেখা দেখা যায়।",
  },
] as const;

export default async function ComplaintsPage() {
  const categories = await db.complaintCategory.findMany({
    orderBy: { sortOrder: "asc" },
    select: { id: true, nameBn: true },
  });

  return (
    <>
      <PageHero
        title="অভিযোগ ও সহযোগিতা"
        subtitle="সমিতির কার্যক্রমে অভিযোগ, পরামর্শ বা সহযোগিতার বিষয় জানান — আমরা প্রতিটি বার্তা গুরুত্ব সহকারে দেখি"
      />

      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {/* Trust strip */}
        <div className="grid gap-4 sm:grid-cols-3">
          {TRUST_POINTS.map((point, i) => (
            <Reveal key={point.title} delay={i * 80}>
              <div className="h-full rounded-2xl border border-border bg-card p-5 shadow-sm">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary" aria-hidden>
                  <point.icon className="h-6 w-6" />
                </span>
                <h2 className="mt-3 font-heading text-base font-bold text-foreground">{point.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{point.description}</p>
              </div>
            </Reveal>
          ))}
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Reveal>
              <ComplaintForm categories={categories} />
            </Reveal>
          </div>

          {/* Sidebar: process + tracking shortcut */}
          <aside className="space-y-5 lg:col-span-1">
            <Reveal delay={120}>
              <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                <h2 className="font-heading text-lg font-bold text-foreground">অভিযোগ প্রক্রিয়া কীভাবে কাজ করে</h2>
                <ol className="mt-4 space-y-4">
                  {[
                    "ফর্ম পূরণ করে অভিযোগ জমা দিন।",
                    "সাথে সাথে ট্র্যাকিং আইডি পাবেন — সংরক্ষণ করুন।",
                    "সংশ্লিষ্ট কমিটি অভিযোগ পর্যালোচনা করবেন।",
                    "প্রয়োজনীয় ব্যবস্থা নিয়ে সমাধান জানানো হবে।",
                  ].map((step, i) => (
                    <li key={step} className="flex gap-3 text-sm leading-relaxed text-muted-foreground">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-gold/15 font-bold text-gold" aria-hidden>
                        {["১", "২", "৩", "৪"][i]}
                      </span>
                      <span className="pt-1">{step}</span>
                    </li>
                  ))}
                </ol>
                <p className="mt-5 flex items-start gap-2 rounded-lg bg-secondary/60 px-3.5 py-3 text-xs leading-relaxed text-secondary-foreground">
                  <Clock className="mt-0.5 size-4 shrink-0" aria-hidden />
                  সাধারণ অভিযোগের নিষ্পত্তির লক্ষ্যমাত্রা ৭ কার্যদিবসের মধ্যে। জরুরি বিষয়ে সমিতির অফিসে যোগাযোগ করুন।
                </p>
              </div>
            </Reveal>

            <Reveal delay={200}>
              <div className="rounded-2xl border border-gold/40 bg-gold/10 p-5 shadow-sm">
                <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-foreground">
                  <FileCheck2 className="size-5 text-gold" aria-hidden /> আগের অভিযোগ দেখুন
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  ট্র্যাকিং আইডি ও মোবাইল নম্বর দিয়ে যেকোনো সময় আপনার অভিযোগের সর্বশেষ অবস্থা দেখতে পারবেন।
                </p>
                <a
                  href="/complaints/track"
                  className="mt-4 inline-flex h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  অবস্থা ট্র্যাক করুন
                </a>
              </div>
            </Reveal>
          </aside>
        </div>
      </div>
    </>
  );
}
