import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Handshake,
  HeartHandshake,
  ScrollText,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/site/reveal";
import { SectionHeading } from "@/components/site/section-heading";
import { StatCounter } from "@/components/site/stat-counter";
import { SITE_DESCRIPTION } from "@/lib/site-defaults";

export const metadata: Metadata = {
  title: { absolute: "ফল আড়তদার ব্যবসায়ী সমবায় সমিতি | FABSS" },
  description: SITE_DESCRIPTION,
};

type Value = { icon: LucideIcon; title: string; text: string };

const VALUES: Value[] = [
  {
    icon: Users,
    title: "ঐক্য",
    text: "সব সদস্য একসাথে, এক কণ্ঠে — পারস্পরিক ভ্রাতৃত্ব ও দায়িত্ববোধ নিয়ে এগিয়ে যাই।",
  },
  {
    icon: HeartHandshake,
    title: "সহযোগিতা",
    text: "একজনের সমস্যা সবার সমস্যা — মিলেমিশে কাজ করে সমাধানের পথ তৈরি করি।",
  },
  {
    icon: ShieldCheck,
    title: "স্বচ্ছতা",
    text: "সমিতির প্রতিটি সিদ্ধান্ত ও কার্যক্রম সদস্যদের কাছে জবাবদিহিমূলক ও স্বচ্ছ থাকে।",
  },
];

/**
 * Temporary demonstration numbers. From Session S5 these come live from the
 * database (homepage stats section); the section below is then replaced.
 */
type DemoStat = { value: number; label: string; icon: ReactNode };

const DEMO_STATS: DemoStat[] = [
  { value: 120, label: "নিবন্ধিত সদস্য", icon: <Users className="h-6 w-6" /> },
  { value: 15, label: "কার্যনির্বাহী সদস্য", icon: <Handshake className="h-6 w-6" /> },
  { value: 24, label: "প্রকাশিত নোটিশ", icon: <ScrollText className="h-6 w-6" /> },
  { value: 36, label: "সমাধানকৃত অভিযোগ", icon: <ShieldCheck className="h-6 w-6" /> },
];

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-primary text-primary-foreground">
        <div
          className="absolute inset-0 bg-gradient-to-br from-[#1B4332] via-primary to-[#0E2A1D]"
          aria-hidden="true"
        />
        <div
          className="absolute -left-32 top-10 h-80 w-80 rounded-full bg-gold/10 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-white/5 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 md:py-24 lg:grid lg:grid-cols-2 lg:items-center lg:gap-12 lg:px-8">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/15 px-4 py-1.5 text-sm font-medium text-gold">
              <Handshake className="h-4 w-4" aria-hidden="true" />
              ঐক্যবদ্ধ ফল আড়তদার ব্যবসায়ীদের প্রতিনিধিত্বকারী সমিতি
            </span>
            <h1 className="mt-6 font-heading text-4xl font-bold leading-[1.3] md:text-5xl md:leading-[1.3]">
              ঐক্য, সম্মান ও সহযোগিতায়{" "}
              <span className="text-gold">এগিয়ে যাই</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-primary-foreground/85">
              {SITE_DESCRIPTION}
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Button
                asChild
                size="lg"
                className="min-h-12 bg-gold px-6 text-[17px] font-semibold text-[#241B02] shadow-lg shadow-gold/20 hover:bg-gold/90"
              >
                <Link href="/about">
                  আমাদের সম্পর্কে জানুন
                  <ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="min-h-12 border-white/40 bg-white/5 px-6 text-[17px] font-medium text-primary-foreground hover:bg-white/15 hover:text-primary-foreground"
              >
                <Link href="/members">সদস্য পরিচিতি</Link>
              </Button>
            </div>
          </Reveal>

          <Reveal delay={150} className="mt-12 lg:mt-0">
            <div className="relative">
              <div className="overflow-hidden rounded-3xl border border-gold/40 shadow-2xl">
                <Image
                  src="/images/hero-market.png"
                  alt="ফলের পাইকারি বাজার — ঝুড়িঝুড়ি তাজা ফল"
                  width={1152}
                  height={864}
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="h-auto w-full object-cover"
                />
              </div>
              <div className="absolute -bottom-6 left-4 right-4 rounded-2xl bg-card p-4 shadow-xl ring-1 ring-black/5 sm:left-8 sm:right-auto sm:max-w-xs">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold">
                    <Handshake className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <p className="text-sm font-medium leading-snug text-foreground">
                    একতাই আমাদের শক্তি, সম্মানই আমাদের প্রতিশ্রুতি
                  </p>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Statistics (temporary demonstration values until Session S5) */}
      <section className="bg-background py-14 md:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="এক নজরে"
            title="আমাদের সমিতি"
            description="সমিতির বর্তমান চিত্র — সদস্য, কমিটি ও কার্যক্রম একসাথে।"
          />
          <div className="mt-10 grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
            {DEMO_STATS.map((stat, index) => (
              <Reveal key={stat.label} delay={index * 100}>
                <StatCounter {...stat} className="h-full" />
              </Reveal>
            ))}
          </div>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            (প্রদর্শনীর জন্য অস্থায়ী সংখ্যা)
          </p>
        </div>
      </section>

      {/* Core values */}
      <section className="bg-secondary/40 py-14 md:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="আমাদের মূলনীতি"
            title="যে স্বপ্নে আমরা এক হয়েছি"
            description="সমিতির প্রতিটি কার্যক্রমের পেছনে রয়েছে এই মূলনীতিগুলো — এগুলোই আমাদের পথ দেখায়।"
          />
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {VALUES.map((value, index) => (
              <Reveal key={value.title} delay={index * 120} className="h-full">
                <div className="h-full rounded-2xl border border-border bg-card p-7 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                    <value.icon className="h-7 w-7" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 font-heading text-xl font-bold">
                    {value.title}
                  </h3>
                  <p className="mt-2.5 leading-relaxed text-muted-foreground">
                    {value.text}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section className="bg-background px-4 pb-16 pt-14 sm:px-6 md:pb-20 lg:px-8">
        <Reveal>
          <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl bg-primary px-6 py-14 text-center text-primary-foreground md:py-16">
            <div
              className="absolute -left-20 -top-20 h-64 w-64 rounded-full bg-gold/15 blur-3xl"
              aria-hidden="true"
            />
            <div
              className="absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-white/5 blur-3xl"
              aria-hidden="true"
            />
            <div className="relative">
              <h2 className="font-heading text-2xl font-bold md:text-3xl">
                সমিতির ঘোষণা ও কার্যক্রমে সবার আগে থাকুন
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-primary-foreground/80">
                নোটিশ বোর্ডে সমিতির সব বিজ্ঞপ্তি প্রকাশ করা হয় — সভা, নির্বাচন ও
                জরুরি ঘোষণা সবকিছু এক জায়গায়।
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-4">
                <Button
                  asChild
                  size="lg"
                  className="min-h-12 bg-gold px-6 text-[17px] font-semibold text-[#241B02] hover:bg-gold/90"
                >
                  <Link href="/notices">নোটিশ বোর্ড দেখুন</Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="min-h-12 border-white/40 bg-white/5 px-6 text-[17px] font-medium text-primary-foreground hover:bg-white/15 hover:text-primary-foreground"
                >
                  <Link href="/committee">কার্যনির্বাহী কমিটি</Link>
                </Button>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
