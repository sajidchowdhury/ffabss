import type { Metadata } from "next";
import { Construction } from "lucide-react";
import { EmptyState } from "@/components/site/empty-state";
import { PageHero } from "@/components/site/page-hero";

export const metadata: Metadata = {
  title: "কার্যনির্বাহী কমিটি",
  description:
    "ফল আড়তদার ব্যবসায়ী সমবায় সমিতির বর্তমান ও পূর্ববর্তী কার্যনির্বাহী কমিটির সদস্যবৃন্দ।",
};

export default function CommitteePage() {
  return (
    <>
      <PageHero
        title="কার্যনির্বাহী কমিটি"
        subtitle="বর্তমান ও পূর্ববর্তী কার্যনির্বাহী কমিটির সদস্যবৃন্দ"
      />
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <EmptyState
          icon={Construction}
          title="বিভাগটি নির্মাণাধীন"
          description="কমিটির সদস্যদের তথ্য প্রশাসক প্যানেল থেকে যুক্ত করা হলে এখানে প্রকাশ পাবে।"
        />
      </div>
    </>
  );
}
