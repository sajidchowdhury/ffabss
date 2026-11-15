"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { NAV_ITEMS, splitSiteNameBn } from "@/lib/site-defaults";
import { cn } from "@/lib/utils";

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

type SiteHeaderProps = {
  nameBn: string;
  shortName: string;
  logoPath: string;
};

/** Sticky green site header with gold active indicators and a mobile drawer — branding from site settings. */
export function SiteHeader({ nameBn, shortName, logoPath }: SiteHeaderProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [line1, line2] = splitSiteNameBn(nameBn);
  const secondLine = line2 ? `${line2} (${shortName})` : shortName;

  return (
    <header className="sticky top-0 z-50 w-full bg-primary text-primary-foreground shadow-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-3 md:h-20">
          <Link
            href="/"
            aria-label="হোমপেজে যান"
            className="flex min-w-0 items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full bg-white ring-2 ring-gold/70 md:h-14 md:w-14">
              <Image
                src={logoPath}
                alt="সমিতির প্রতীক"
                fill
                sizes="56px"
                className="object-cover"
                priority
                unoptimized={logoPath.startsWith("/uploads/")}
              />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-heading text-[15px] font-semibold md:text-lg">
                {line1 || nameBn}
              </span>
              <span className="block truncate text-xs text-primary-foreground/75 md:text-sm">
                {secondLine}
              </span>
            </span>
          </Link>

          <nav
            className="hidden items-center gap-1 lg:flex"
            aria-label="প্রধান মেনু"
          >
            {NAV_ITEMS.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative rounded-lg px-3 py-2.5 text-[15px] font-medium transition-colors hover:bg-white/10",
                    active && "text-gold"
                  )}
                >
                  {item.label}
                  {active && (
                    <span
                      className="absolute inset-x-3 bottom-0.5 h-0.5 rounded-full bg-gold"
                      aria-hidden="true"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label="মেনু খুলুন"
                className="flex h-11 w-11 items-center justify-center rounded-lg transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold lg:hidden"
              >
                <Menu className="h-6 w-6" aria-hidden="true" />
              </button>
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-80 border-primary-foreground/10 bg-primary p-0 text-primary-foreground"
            >
              <SheetHeader className="border-b border-white/10 p-5">
                <div className="flex items-center gap-3">
                  <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full bg-white ring-2 ring-gold/70">
                    <Image
                      src={logoPath}
                      alt="সমিতির প্রতীক"
                      fill
                      sizes="44px"
                      className="object-cover"
                      unoptimized={logoPath.startsWith("/uploads/")}
                    />
                  </span>
                  <SheetTitle className="text-left font-heading text-base leading-snug">
                    {line1 || nameBn}{" "}
                    <span className="block text-sm font-normal text-primary-foreground/75">
                      {secondLine}
                    </span>
                  </SheetTitle>
                </div>
                <SheetDescription className="sr-only">
                  সমিতির ওয়েবসাইটের প্রধান মেনু
                </SheetDescription>
              </SheetHeader>
              <nav className="flex flex-col gap-1 p-4" aria-label="মোবাইল মেনু">
                {NAV_ITEMS.map((item) => {
                  const active = isActive(pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center rounded-xl px-4 py-3.5 text-[17px] font-medium transition-colors hover:bg-white/10",
                        active && "bg-white/10 text-gold"
                      )}
                    >
                      {active && (
                        <span
                          className="mr-3 h-1.5 w-1.5 rounded-full bg-gold"
                          aria-hidden="true"
                        />
                      )}
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      <div
        className="h-0.5 w-full bg-gradient-to-r from-transparent via-gold/70 to-transparent"
        aria-hidden="true"
      />
    </header>
  );
}
