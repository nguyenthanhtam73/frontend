/**
 * Facebook / Messenger / TikTok / Zalo in-app browser detection.
 *
 * Their Android builds are plain WebViews (`; wv`), the same marker DaDiary's
 * own app carries, so only the host app's UA token counts as a match.
 */

import { DADIARY_APP_UA, readDisplayMode } from "@/lib/android-beta-banner";

export type InAppBrowser = "facebook" | "messenger" | "tiktok" | "zalo";
export type MobileOs = "ios" | "android" | "other";

export const IN_APP_NAMES: Record<InAppBrowser, string> = {
  facebook: "Facebook",
  messenger: "Messenger",
  tiktok: "TikTok",
  zalo: "Zalo",
};

// Messenger first: its UA also carries the Facebook tokens.
const APPS: readonly [InAppBrowser, RegExp][] = [
  ["messenger", /MessengerForiOS|FB_IAB\/(?:Orca|MESSENGER)|FBAN\/Messenger/i],
  ["facebook", /\bFB_IAB\b|\bFBAN\/|\bFBAV\//],
  ["tiktok", /musical_ly|\btrill_|BytedanceWebview|\bTikTok\b|\baweme\b/i],
  ["zalo", /\bZalo\b|ZaloTheme|ZaloLanguage/],
];

export function detectInAppBrowser(userAgent: string): InAppBrowser | null {
  if (DADIARY_APP_UA.test(userAgent) || /\bInstagram\b/.test(userAgent)) return null;
  return APPS.find(([, pattern]) => pattern.test(userAgent))?.[0] ?? null;
}

export function detectMobileOs(userAgent: string): MobileOs {
  if (/Android/i.test(userAgent)) return "android";
  // iPad in-app browsers may send a desktop Mac UA.
  if (/iPhone|iPad|iPod|Macintosh/.test(userAgent)) return "ios";
  return "other";
}

export function iosMajorVersion(userAgent: string): number {
  const match = /\bOS (\d+)_/.exec(userAgent) ?? /\bFBSV\/(\d+)/.exec(userAgent);
  return match ? Number(match[1]) : 0;
}

/** The in-app browser this page is running in. Null on the server. */
export function readInAppBrowser(): InAppBrowser | null {
  if (typeof window === "undefined" || typeof navigator === "undefined") return null;
  const app = detectInAppBrowser(navigator.userAgent ?? "");
  if (!app) return null;
  // DaDiary's Android app (TWA referrer) and installed web app never count.
  if (typeof document !== "undefined" && document.referrer?.startsWith("android-app://vn.dadiary")) {
    return null;
  }
  const match = window.matchMedia?.bind(window);
  if (match && readDisplayMode((query) => match(query).matches) !== "browser") return null;
  return app;
}
