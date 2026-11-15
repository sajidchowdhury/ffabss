import Image from "next/image";
import Link from "next/link";
import { Facebook, MapPin, Phone, Youtube, type LucideIcon } from "lucide-react";
import {
  NAV_ITEMS,
  SITE_CONTACT,
  SITE_NAME_BN,
  SITE_NAME_BN_LINE1,
  SITE_NAME_BN_LINE2,
  SITE_TAGLINE,
} from "@/lib/site-defaults";
import { toBn } from "@/lib/bangla";

type SocialLink = {
  href: string;
  label: string;
  icon: LucideIcon;
};

/** Deep green site footer. Contact column renders only once configured. */
export function SiteFooter() {
  const year = toBn(new Date().getFullYear());

  const socialLinks: SocialLink[] = (
    [
      { href: SITE_CONTACT.facebook, label: "ফেসবুক পেজ", icon: Facebook },
      { href: SITE_CONTACT.youtube, label: "ইউটিউব চ্যানেল", icon: Youtube },
    ] as SocialLink[]
  ).filter((link) => link.href);

  const hasContact = Boolean(
    SITE_CONTACT.address || SITE_CONTACT.phone || SITE_CONTACT.email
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
              <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-white ring-2 ring-gold/60">
                <Image
                  src="/images/logo.png"
                  alt="সমিতির প্রতীক"
                  fill
                  sizes="48px"
                  className="object-cover"
                />
              </span>
              <div className="leading-tight">
                <p className="font-heading font-semibold">
                  {SITE_NAME_BN_LINE1}
                </p>
                <p className="text-sm text-primary-foreground/75">
                  {SITE_NAME_BN_LINE2}
                </p>
              </div>
            </div>
            <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-primary-foreground/80">
              {SITE_TAGLINE}
            </p>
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
                {SITE_CONTACT.address && (
                  <li className="flex gap-2">
                    <MapPin
                      className="mt-0.5 h-5 w-5 shrink-0 text-gold"
                      aria-hidden="true"
                    />
                    <span>{SITE_CONTACT.address}</span>
                  </li>
                )}
                {SITE_CONTACT.phone && (
                  <li className="flex gap-2">
                    <Phone
                      className="mt-0.5 h-5 w-5 shrink-0 text-gold"
                      aria-hidden="true"
                    />
                    <a
                      href={`tel:${SITE_CONTACT.phone}`}
                      className="transition-colors hover:text-primary-foreground hover:underline"
                    >
                      {toBn(SITE_CONTACT.phone)}
                    </a>
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>

        <div className="mt-10 border-t border-white/10 pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-5">
          <p className="text-center text-sm text-primary-foreground/70">
            © {year} {SITE_NAME_BN} — সর্বস্বত্ব সংরক্ষিত
          </p>
        </div>
      </div>
    </footer>
  );
}
