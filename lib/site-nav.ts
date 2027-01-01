/** Path helpers shared by header + footer chrome. */

export const BE_DA_INTRO_PATH = "/gioi-thieu-be-da";
export const ABOUT_PATH = "/ve-dadiary";
import { HOI_DAP_PATH } from "@/lib/marketing/hoi-dap-faq";

export { HOI_DAP_PATH };

export function normalizePath(path: string) {
  const trimmed = path.split("?")[0].replace(/\/$/, "");
  return trimmed === "" ? "/" : trimmed;
}

const LOCALE_PREFIX = /^\/en(?=\/|$)/;

/** Strip optional `/en` so funnel checks work with locale-prefixed URLs. */
function appPath(pathname: string) {
  const bare = normalizePath(pathname);
  if (bare === "/en") return "/";
  if (LOCALE_PREFIX.test(bare)) return bare.replace(LOCALE_PREFIX, "") || "/";
  return bare;
}

/**
 * Guest photo → starter routine → signup screens.
 * Install banners here compete with the save/register CTA.
 */
export function isOnboardingFunnelPath(pathname: string) {
  const p = appPath(pathname);
  return (
    p === "/onboarding" ||
    p.startsWith("/onboarding/") ||
    p === "/login" ||
    p === "/register"
  );
}

/**
 * Conversion funnel where marketing header/footer chips steal focus
 * (especially ~390px). Includes check-in plus the onboarding/auth funnel.
 *
 * Guests only — signed-in users keep the app nav (Check-in / Progress /
 * Routine / Cabinet / …) on these same routes. PWA install-banner hiding
 * still uses the path-only form (`signedIn` defaults to false).
 */
export function hidesFunnelMarketingNav(pathname: string, signedIn = false) {
  if (signedIn) return false;
  const p = appPath(pathname);
  return isOnboardingFunnelPath(pathname) || p === "/check-in";
}

/** Login/register only — the wizard itself can still show a first-check-in CTA. */
export function isAuthEntryPath(pathname: string) {
  const p = appPath(pathname);
  return p === "/login" || p === "/register";
}

/**
 * Conversion-critical screens where the install banner collides with CTAs
 * or the sticky billing bar. Update toasts still show.
 */
export function hidesPwaInstallBanner(pathname: string) {
  const p = appPath(pathname);
  return hidesFunnelMarketingNav(pathname) || p === "/pricing" || p.startsWith("/caro/invite/");
}

/** Marketing surfaces where guests see the short funnel nav. */
export function isMarketingPath(pathname: string) {
  const p = normalizePath(pathname);
  return (
    p === "/" ||
    p === "/pricing" ||
    p === "/guides" ||
    p.startsWith("/guides/") ||
    p === "/tools" ||
    p.startsWith("/tools/") ||
    p === "/login" ||
    p === "/register" ||
    p === "/privacy" ||
    p === "/terms" ||
    p === "/delete-account" ||
    p === BE_DA_INTRO_PATH ||
    p === ABOUT_PATH ||
    p === HOI_DAP_PATH ||
    p.startsWith("/payment") ||
    p.startsWith("/share")
  );
}

/** A tab's edges, measured from the start of the strip's scroll content. */
export type NavTab = { left: number; right: number };

export type NavStrip = {
  tabs: readonly NavTab[];
  width: number;
  maxScroll: number;
  /** Width of the chevron that covers an edge with more tabs behind it. */
  inset: number;
};

/**
 * Scroll position that shows the active tab. It starts on a tab boundary, so a
 * label is not cut in half next to the leading chevron.
 */
export function navStripScrollLeft({ tabs, width, maxScroll, inset }: NavStrip, active: number): number {
  const target = tabs[active];
  if (!target || maxScroll <= 0 || target.right <= width - inset) return 0;
  const first = tabs.findIndex((tab) => tab.left - inset >= target.right + inset - width);
  const start = first >= 0 && first <= active ? tabs[first] : target;
  return Math.min(maxScroll, Math.max(0, start.left - inset));
}

/** Which edges hide more tabs, and which tabs an edge would slice. */
export function navStripEdges({ tabs, width, maxScroll, inset }: NavStrip, scrollLeft: number) {
  const before = scrollLeft > 1;
  const after = scrollLeft < maxScroll - 1;
  const from = scrollLeft + (before ? inset : 0) - 1;
  const to = scrollLeft + width - (after ? inset : 0) + 1;
  return { before, after, clipped: tabs.map((tab) => tab.left < from || tab.right > to) };
}

/** Routes with a sticky/fixed bar at the bottom of the phone viewport. */
export function hasMobileBottomChrome(pathname: string) {
  const p = appPath(pathname);
  return (
    p === "/pricing" ||
    p === "/check-in" ||
    p === "/routine" ||
    p === "/onboarding/coach-welcome"
  );
}
