import type { Metadata } from "next";
import { Construction } from "lucide-react";
import { EmptyState } from "@/components/site/empty-state";
import { PageHero } from "@/components/site/page-hero";

export const metadata: Metadata = {
  title: "সদস্য পরিচিতি",
  description:
    "ফল আড়তদার ব্যবসায়ী সমবায় সমিতির সকল সদস্য ও তাঁদের ব্যবসাপ্রতিষ্ঠানের তালিকা।",
};

export default function MembersPage() {
  return (
    <>
      <PageHero
        title="সদস্য পরিচিতি"
        subtitle="সমিতির সকল সদস্য ও তাঁদের ব্যবসাপ্রতিষ্ঠানের তালিকা"
      />
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <EmptyState
          icon={Construction}
          title="বিভাগটি নির্মাণাধীন"
          description="সদস্যদের তথ্য প্রশাসক প্যানেল থেকে যুক্ত করা হলে এখানে প্রকাশ পাবে।"
        />
      </div>
    </>
  );
}
