/**
 * /complaints/track — §S12-a public status lookup.
 * Privacy-sensitive: excluded from search indexing (robots noindex) since it
 * reveals status timelines; the page itself requires BOTH tracking ID and
 * the submitter's mobile.
 */
import { ComplaintTrack } from "@/components/site/complaint-track";
import { PageHero } from "@/components/site/page-hero";
import { Reveal } from "@/components/site/reveal";
import { KeyRound } from "lucide-react";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return buildPageMetadata({
    path: "/complaints/track",
    title: "অভিযোগ ট্র্যাকিং",
    description: "ট্র্যাকিং আইডি ও মোবাইল নম্বর দিয়ে আপনার অভিযোগের সর্বশেষ অবস্থা দেখুন।",
    robots: { index: false, follow: false },
  });
}

export default function ComplaintTrackPage() {
  return (
    <>
      <PageHero
        title="অভিযোগ ট্র্যাকিং"
        subtitle="ট্র্যাকিং আইডি ও মোবাইল নম্বর দিয়ে আপনার অভিযোগের সর্বশেষ অবস্থা জানুন"
      />

      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <Reveal>
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-border bg-secondary/50 p-4 text-sm leading-relaxed text-secondary-foreground">
            <KeyRound className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <p>
              ট্র্যাকিং আইডি পাওয়া যায় অভিযোগ জমা দেওয়ার পর — <span dir="ltr" className="font-mono font-semibold">FABSS-C-YYYY-NNNN</span>{" "}
              ফরম্যাটে। আইডি হারিয়ে ফেললে সমিতির অফিসে আপনার মোবাইল নম্বর জানিয়ে যোগাযোগ করুন।
            </p>
          </div>
        </Reveal>
        <Reveal delay={100}>
          <ComplaintTrack />
        </Reveal>
      </div>
    </>
  );
}
