import Image from "next/image";
import Link from "next/link";
import { Facebook, MapPin, MessageCircle, Phone, Youtube, type LucideIcon } from "lucide-react";
import { NAV_ITEMS, splitSiteNameBn } from "@/lib/site-defaults";
import { toBn } from "@/lib/bangla";
import type { PublicSiteConfig } from "@/lib/settings";

type SocialLink = {
  href: string;
  label: string;
  icon: LucideIcon;
};

/** Deep green site footer — name, tagline, logo, contact and socials all come from site settings. */
export function SiteFooter({ config }: { config: PublicSiteConfig }) {
  const year = toBn(new Date().getFullYear());
  const [line1, line2] = splitSiteNameBn(config.nameBn);

  const socialLinks: SocialLink[] = (
    [
      { href: config.facebook, label: "ফেসবুক পেজ", icon: Facebook },
      { href: config.youtube, label: "ইউটিউব চ্যানেল", icon: Youtube },
      { href: config.whatsappLink, label: "হোয়াটসঅ্যাপ", icon: MessageCircle },
    ] as SocialLink[]
  ).filter((link) => link.href);

  const hasContact = Boolean(
    config.address || config.phone || config.email
  );

  return (
    <footer className="mt-auto bg-primary text-primary-foreground">
      <div
        className="h-0.5 w-full bg-gradient-to-r from-transparent via-gold/70 to-transparent"
        aria-hidden="true"
      />
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div
          className={
            hasContact
              ? "grid gap-10 md:grid-cols-3"
              : "grid gap-10 md:grid-cols-2"
          }
        >
          {/* Brand */}
          <div>
            <div className="flex items-center gap-3">
              <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full bg-white ring-2 ring-gold/60 sm:h-[4.5rem] sm:w-[4.5rem]">
                <Image
                  src={config.logoPath}
                  alt="সমিতির প্রতীক"
                  fill
                  sizes="72px"
                  className="object-cover"
                  unoptimized={config.logoPath.startsWith("/uploads/")}
                />
              </span>
              <div className="leading-tight">
                <p className="font-heading font-semibold">
                  {line1 || config.nameBn}
                </p>
                {line2 && (
                  <p className="text-sm text-primary-foreground/75">{line2}</p>
                )}
              </div>
            </div>
            <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-primary-foreground/80">
              {config.tagline}
            </p>
            {config.establishedYear && (
              <p className="mt-2 text-sm text-primary-foreground/70">
                প্রতিষ্ঠাকাল: {toBn(config.establishedYear)} ইং
              </p>
            )}
            {socialLinks.length > 0 && (
              <div className="mt-5 flex gap-3">
                {socialLinks.map((social) => (
                  <a
                    key={social.label}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-gold hover:text-[#241B02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                  >
                    <social.icon className="h-5 w-5" aria-hidden="true" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Important links */}
          <nav aria-label="ফুটার লিংক">
            <h3 className="font-heading text-lg font-semibold text-gold">
              গুরুত্বপূর্ণ লিংক
            </h3>
            <ul className="mt-4 space-y-1">
              {NAV_ITEMS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="flex min-h-11 items-center rounded-lg px-2 text-[15px] text-primary-foreground/85 transition-colors hover:bg-white/10 hover:text-primary-foreground"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Contact — appears only after the administrator adds details */}
          {hasContact && (
            <div>
              <h3 className="font-heading text-lg font-semibold text-gold">
                যোগাযোগ
              </h3>
              <ul className="mt-4 space-y-3 text-[15px] text-primary-foreground/85">
                {config.address && (
                  <li className="flex gap-2">
                    <MapPin
                      className="mt-0.5 h-5 w-5 shrink-0 text-gold"
                      aria-hidden="true"
                    />
                    <span className="whitespace-pre-line">{config.address}</span>
                  </li>
                )}
                {config.phone && (
                  <li className="flex gap-2">
                    <Phone
                      className="mt-0.5 h-5 w-5 shrink-0 text-gold"
                      aria-hidden="true"
                    />
                    <a
                      href={`tel:${config.phone.replace(/\s+/g, "")}`}
                      className="transition-colors hover:text-primary-foreground hover:underline"
                    >
                      {toBn(config.phone)}
                    </a>
                  </li>
                )}
                {config.email && (
                  <li className="flex gap-2">
                    <span className="mt-0.5 h-5 w-5 shrink-0 text-center font-bold text-gold" aria-hidden="true">
                      @
                    </span>
                    <a
                      href={`mailto:${config.email}`}
                      dir="ltr"
                      className="break-all transition-colors hover:text-primary-foreground hover:underline"
                    >
                      {config.email}
                    </a>
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>

        <div className="mt-10 space-y-1.5 border-t border-white/10 pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-5">
          {config.footerText && (
            <p className="text-center text-sm text-primary-foreground/75 whitespace-pre-line">
              {config.footerText}
            </p>
          )}
          <p className="text-center text-sm text-primary-foreground/70">
            © {year} {config.nameBn} — সর্বস্বত্ব সংরক্ষিত
          </p>
        </div>
      </div>
    </footer>
  );
}
