import type { Metadata } from "next";
import { Construction } from "lucide-react";
import { EmptyState } from "@/components/site/empty-state";
import { PageHero } from "@/components/site/page-hero";

export const metadata: Metadata = {
  title: "নোটিশ বোর্ড",
  description: "ফল আড়তদার ব্যবসায়ী সমবায় সমিতির বিজ্ঞপ্তি ও ঘোষণাসমূহ।",
};

export default function NoticesPage() {
  return (
    <>
      <PageHero
        title="নোটিশ বোর্ড"
        subtitle="সমিতির বিজ্ঞপ্তি ও ঘোষণাসমূহ"
      />
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <EmptyState
          icon={Construction}
          title="বিভাগটি নির্মাণাধীন"
          description="নোটিশ প্রকাশের ব্যবস্থা চূড়ান্ত হলে এখানে সমিতির সব বিজ্ঞপ্তি দেখা যাবে।"
        />
      </div>
    </>
  );
}
