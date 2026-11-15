import type { Metadata } from "next";
import { Construction } from "lucide-react";
import { EmptyState } from "@/components/site/empty-state";
import { PageHero } from "@/components/site/page-hero";

export const metadata: Metadata = {
  title: "অভিযোগ ও সহযোগিতা",
  description:
    "অভিযোগ জানান অথবা ট্র্যাকিং আইডি দিয়ে আপনার অভিযোগের সমাধানের অবস্থা দেখুন।",
};

export default function ComplaintsPage() {
  return (
    <>
      <PageHero
        title="অভিযোগ ও সহযোগিতা"
        subtitle="অভিযোগ জানান অথবা ট্র্যাকিং আইডি দিয়ে সমাধানের অবস্থা দেখুন"
      />
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <EmptyState
          icon={Construction}
          title="বিভাগটি নির্মাণাধীন"
          description="অভিযোগ জানানোর ফর্ম চূড়ান্ত হলে এখান থেকে সহজেই অভিযোগ জানাতে পারবেন।"
        />
      </div>
    </>
  );
}
