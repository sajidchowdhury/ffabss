"use client";

/**
 * AdminShell — role-aware Bengali admin chrome (§5.1/§5.3).
 * Desktop: collapsible fixed sidebar. Mobile: Sheet drawer. Topbar shows the
 * signed-in user with a role badge and logout.
 */
import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronsLeft, ChevronsRight, LogOut, Menu, Sprout, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ADMIN_NAV } from "@/components/admin/admin-navigation";
import { can, ROLE_LABELS_BN, type Role } from "@/lib/rbac";
import { cn } from "@/lib/utils";

export type ShellUser = { name: string; email: string; role: string };

function NavItems({ role, collapsed, onNavigate }: { role: string; collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const groups = useMemo(
    () =>
      ADMIN_NAV.map((group) => ({
        ...group,
        items: group.items.filter((item) => can(role, item.capability)),
      })).filter((group) => group.items.length > 0),
    [role],
  );

  return (
    <nav aria-label="প্রশাসক মেনু" className="flex-1 overflow-y-auto px-3 py-4 space-y-5 admin-scroll">
      {groups.map((group) => (
        <div key={group.title}>
          {!collapsed && (
            <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wide text-sidebar-foreground/60">{group.title}</p>
          )}
          <ul className="space-y-1">
            {group.items.map((item) => {
              const active = pathname === item.href;
              if (!item.ready) {
                return (
                  <li key={item.href}>
                    <span
                      aria-disabled="true"
                      className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-sidebar-foreground/40 cursor-not-allowed"
                      title="শীঘ্রৈ আসছে"
                    >
                      <item.icon className="size-4 shrink-0" aria-hidden />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                      {!collapsed && <Badge variant="outline" className="ml-auto text-[10px] px-1.5 py-0 border-sidebar-foreground/20 text-sidebar-foreground/50">শীঘ্রৈ</Badge>}
                    </span>
                  </li>
                );
              }
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors min-h-[44px]",
                      active
                        ? "bg-sidebar-primary text-sidebar-primary-foreground font-medium shadow-sm"
                        : "text-sidebar-foreground/85 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                    )}
                  >
                    <item.icon className="size-4 shrink-0" aria-hidden />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function SidebarInner({
  role,
  collapsed,
  shortName,
  onNavigate,
}: {
  role: string;
  collapsed: boolean;
  shortName: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border">
      <div className="flex items-center gap-2.5 px-4 h-16 border-b border-sidebar-border shrink-0">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-sidebar-primary-foreground">
          <Sprout className="size-5" aria-hidden />
        </span>
        {!collapsed && (
          <div className="leading-tight">
            <p className="text-sm font-semibold">{shortName} প্রশাসক</p>
            <p className="text-[11px] text-sidebar-foreground/60">ব্যবস্থাপনা প্যানেল</p>
          </div>
        )}
      </div>
      <NavItems role={role} collapsed={collapsed} onNavigate={onNavigate} />
    </div>
  );
}

export function AdminShell({
  user,
  shortName,
  siteNameBn,
  children,
}: {
  user: ShellUser;
  shortName: string;
  siteNameBn: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const role = user.role as Role;
  const roleLabel = ROLE_LABELS_BN[role] ?? user.role;

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden lg:block transition-[width] duration-200",
          collapsed ? "w-[68px]" : "w-64",
        )}
      >
        <SidebarInner role={user.role} collapsed={collapsed} shortName={shortName} />
      </aside>

      {/* Topbar */}
      <header
        className={cn(
          "fixed top-0 right-0 left-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-background/95 backdrop-blur px-4 lg:pl-[calc(var(--sb)+1rem)] pr-4 transition-[padding] duration-200",
        )}
        style={{ "--sb": collapsed ? "68px" : "256px" } as React.CSSProperties}
      >
        <Button
          variant="outline"
          size="icon"
          className="lg:hidden"
          aria-label="মেনু খুলুন"
          onClick={() => setMobileOpen(true)}
        >
          <Menu className="size-5" aria-hidden />
        </Button>

        <div className="lg:hidden flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Sprout className="size-4" aria-hidden />
          </span>
          <span className="text-sm font-semibold">{shortName} প্রশাসক</span>
        </div>

        <div className="hidden lg:flex items-center gap-2 text-sm text-muted-foreground">
          <span>{siteNameBn} — ব্যবস্থাপনা সিস্টেম</span>
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <div className="text-right leading-tight hidden sm:block">
            <p className="text-sm font-medium">{user.name}</p>
            <p className="text-[11px] text-muted-foreground">{user.email}</p>
          </div>
          <Badge className="bg-primary/10 text-primary border border-primary/20 hover:bg-primary/10">{roleLabel}</Badge>
          <Button
            variant="outline"
            size="icon"
            aria-label="লগআউট করুন"
            title="লগআউট"
            className="text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
            onClick={logout}
          >
            <LogOut className="size-4" aria-hidden />
          </Button>
        </div>
      </header>

      {/* Desktop collapse toggle */}
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        aria-label={collapsed ? "সাইডবার প্রসারিত করুন" : "সাইডবার সংকুচিত করুন"}
        className="hidden lg:flex fixed bottom-5 z-30 size-8 items-center justify-center rounded-full border border-sidebar-border bg-background shadow-sm text-muted-foreground hover:text-foreground transition-[left] duration-200"
        style={{ left: collapsed ? "52px" : "240px" }}
      >
        {collapsed ? <ChevronsRight className="size-4" aria-hidden /> : <ChevronsLeft className="size-4" aria-hidden />}
      </button>

      {/* Mobile drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetTrigger asChild>
          <span className="hidden" aria-hidden />
        </SheetTrigger>
        <SheetContent side="left" className="w-72 p-0 [&>button]:hidden">
          <SheetHeader className="sr-only">
            <SheetTitle>প্রশাসক মেনু</SheetTitle>
          </SheetHeader>
          <div className="relative h-full">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="মেনু বন্ধ করুন"
              className="absolute right-3 top-4 z-10 rounded-md p-2 text-sidebar-foreground/70 hover:bg-sidebar-accent"
            >
              <X className="size-4" aria-hidden />
            </button>
            <NavItems role={user.role} collapsed={false} onNavigate={() => setMobileOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>

      {/* Content */}
      <main className="pt-16">
        <div className={cn("min-h-[calc(100vh-4rem)] transition-[padding] duration-200", collapsed ? "lg:pl-[68px]" : "lg:pl-64")}>
          <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</div>
        </div>
      </main>
    </div>
  );
}
