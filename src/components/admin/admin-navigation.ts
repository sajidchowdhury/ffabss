/**
 * Admin sidebar model — PROJECT_PLAN.md §5.1 (Bengali labels), filtered by
 * §5.2 capabilities. Items for future sessions carry ready=false and render
 * as "শীঘ্রৈ" (coming soon) placeholders that cannot be clicked.
 */
import {
  ArrowDownLeft,
  ArrowUpRight,
  BadgeCheck,
  BadgePlus,
  FolderDown,
  Globe2,
  History,
  LayoutDashboard,
  ListTree,
  Megaphone,
  MessageSquarePlus,
  MessageSquareWarning,
  Network,
  ScrollText,
  Settings2,
  Tags,
  UserCog,
  UsersRound,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { Capability } from "@/lib/rbac";

export type AdminNavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  capability: Capability;
  ready: boolean;
};

export type AdminNavGroup = {
  title: string;
  items: AdminNavItem[];
};

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    title: "ড্যাশবোর্ড",
    items: [
      { label: "সারসংক্ষেপ", href: "/admin", icon: LayoutDashboard, capability: "dashboard", ready: true },
    ],
  },
  {
    title: "ওয়েবসাইট ব্যবস্থাপনা",
    items: [
      { label: "হোমপেজ সেকশন", href: "/admin/homepage", icon: Globe2, capability: "homepage", ready: true },
      { label: "সভাপতি ও সম্পাদকের বাণী", href: "/admin/homepage/messages", icon: BadgePlus, capability: "homepage", ready: true },
      { label: "আমাদের সম্পর্কে", href: "/admin/about", icon: ScrollText, capability: "about", ready: true },
      { label: "সেটিংস", href: "/admin/settings", icon: Settings2, capability: "settings", ready: true },
    ],
  },
  {
    title: "কমিটি ব্যবস্থাপনা",
    items: [
      { label: "বর্তমান কমিটি", href: "/admin/committee", icon: Network, capability: "committees", ready: true },
      { label: "পূর্ববর্তী কমিটি", href: "/admin/committee/former", icon: History, capability: "committees", ready: true },
      { label: "পদের তালিকা", href: "/admin/committee/positions", icon: ListTree, capability: "committees", ready: true },
    ],
  },
  {
    title: "সদস্য ব্যবস্থাপনা",
    items: [
      { label: "সকল সদস্য", href: "/admin/members", icon: UsersRound, capability: "members", ready: true },
      { label: "নতুন সদস্য", href: "/admin/members/new", icon: UserCog, capability: "members", ready: true },
      { label: "সদস্য ক্যাটাগরি", href: "/admin/members/categories", icon: Tags, capability: "members", ready: true },
      { label: "ইমপোর্ট / এক্সপোর্ট", href: "/admin/members/import", icon: FolderDown, capability: "members", ready: true },
    ],
  },
  {
    title: "নোটিশ ব্যবস্থাপনা",
    items: [
      { label: "সকল নোটিশ", href: "/admin/notices", icon: Megaphone, capability: "notices", ready: true },
      { label: "নতুন নোটিশ", href: "/admin/notices/new", icon: Wrench, capability: "notices", ready: true },
      { label: "নোটিশ ক্যাটাগরি", href: "/admin/notices/categories", icon: Tags, capability: "notices", ready: true },
    ],
  },
  {
    title: "অভিযোগ ব্যবস্থাপনা",
    items: [
      { label: "সকল অভিযোগ", href: "/admin/complaints", icon: MessageSquareWarning, capability: "complaints", ready: true },
      { label: "নতুন অভিযোগ", href: "/admin/complaints?status=NEW", icon: MessageSquarePlus, capability: "complaints", ready: true },
      { label: "সমাধান হয়েছে", href: "/admin/complaints?status=RESOLVED", icon: BadgeCheck, capability: "complaints", ready: true },
    ],
  },
  {
    title: "হিসাবরক্ষণ",
    items: [
      { label: "হিসাবের সারসংক্ষেপ", href: "/admin/accounts", icon: Wallet, capability: "accounts", ready: true },
      { label: "খাত ব্যবস্থাপনা", href: "/admin/accounts/heads", icon: ListTree, capability: "accounts", ready: false },
      { label: "আয়", href: "/admin/accounts/income", icon: ArrowDownLeft, capability: "accounts", ready: false },
      { label: "ব্যয়", href: "/admin/accounts/expense", icon: ArrowUpRight, capability: "accounts", ready: false },
      { label: "প্রতিবেদন", href: "/admin/accounts/report", icon: ScrollText, capability: "accounts", ready: false },
      { label: "হিসাব সেটিংস", href: "/admin/accounts/settings", icon: Settings2, capability: "accounts", ready: false },
    ],
  },
  {
    title: "সিস্টেম",
    items: [
      { label: "মিডিয়া লাইব্রেরি", href: "/admin/media", icon: FolderDown, capability: "media", ready: true },
      { label: "ব্যবহারকারী ও ভূমিকা", href: "/admin/users", icon: UserCog, capability: "users", ready: true },
      { label: "কার্যক্রম লগ", href: "/admin/logs", icon: ScrollText, capability: "logs", ready: true },
    ],
  },
];
