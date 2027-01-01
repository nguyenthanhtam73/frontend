"use client";

import { useTranslations } from "next-intl";

import { Link, usePathname } from "@/i18n/navigation";
import {
  ABOUT_PATH,
  BE_DA_INTRO_PATH,
  HOI_DAP_PATH,
  hidesFunnelMarketingNav,
  normalizePath,
} from "@/lib/site-nav";
import { useHasAppSession, useShowGuestNav } from "@/lib/use-show-guest-nav";

const linkClass =
  "inline-flex min-h-9 items-center hover:text-foreground focus-visible:outline-none focus-visible:underline";

/**
 * Footer links follow the same guest vs signed-in split as the header:
 * guests on marketing pages get the short funnel; app routes / logged-in
 * get product links (no admin — those stay in the header).
 * Funnel screens hide marketing chips for guests only — signed-in users
 * keep product links.
 */
export function SiteFooterNav() {
  const t = useTranslations("common");
  const pathname = usePathname();
  const showGuestNav = useShowGuestNav();
  const hasSession = useHasAppSession();

  const legalLinks = [
    { href: "/privacy" as const, label: t("footer.privacy") },
    { href: "/terms" as const, label: t("footer.terms") },
    { href: "/delete-account" as const, label: t("footer.deleteAccount") },
  ];

  const aboutLinks = [
    { href: BE_DA_INTRO_PATH, label: t("footer.beDaIntro") },
    { href: ABOUT_PATH, label: t("footer.about") },
    { href: HOI_DAP_PATH, label: t("footer.hoiDap") },
  ];

  const guestLinks = [
    { href: "/#how" as const, label: t("nav.howItWorks") },
    { href: "/guides" as const, label: t("nav.guides") },
    { href: "/tools/kiem-tra-dung-chung-my-pham" as const, label: t("nav.compatibility") },
    { href: "/pricing" as const, label: t("nav.pricing") },
    { href: "/#faq" as const, label: t("nav.faq") },
    { href: "/register" as const, label: t("register") },
    { href: "/login" as const, label: t("signIn") },
    ...aboutLinks,
    ...legalLinks,
  ].filter((link) => normalizePath(link.href) !== normalizePath(pathname));

  const signedInLinks = [
    { href: "/onboarding" as const, label: t("nav.start") },
    { href: "/routine" as const, label: t("nav.routine") },
    { href: "/check-in" as const, label: t("nav.checkIn") },
    { href: "/cabinet" as const, label: t("nav.cabinet") },
    { href: "/progress" as const, label: t("nav.progress") },
    { href: "/pricing" as const, label: t("nav.pricing") },
    { href: "/settings" as const, label: t("nav.settings") },
    { href: "/feedback" as const, label: t("nav.feedback") },
    ...aboutLinks,
    ...legalLinks,
  ];

  const hideMarketing = hidesFunnelMarketingNav(pathname, hasSession);
  const links = hideMarketing
    ? legalLinks.filter((link) => normalizePath(link.href) !== normalizePath(pathname))
    : showGuestNav
      ? guestLinks
      : signedInLinks;

  return (
    <nav
      aria-label={t("footer.navAria")}
      data-testid="site-footer-nav"
      data-funnel-legal={hideMarketing ? "true" : "false"}
      className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground"
    >
      {links.map((link) => (
        <Link key={link.href} className={linkClass} href={link.href}>
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
