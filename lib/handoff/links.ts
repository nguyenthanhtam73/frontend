/**
 * URLs for the browser handoff (nguyenthanhtam73/backend PR #120).
 *
 * The one-time token rides in the fragment, which never reaches a server. Only
 * the Android intent link uses `?t=` because the intent URI reserves the last
 * `#` for `#Intent;…`; putting `#t=` before that is not reliable across WebViews.
 */

import { sanitizeAuthReturnPath } from "@/lib/auth/return-path";
import { iosMajorVersion, type InAppBrowser, type MobileOs } from "@/lib/handoff/in-app-browser";

export const HANDOFF_PATH = "/handoff";

const HANDOFF_PATHNAME = /^\/(?:(?:en|vi)\/)?handoff\/?$/;
const TOKEN = /^[A-Za-z0-9_-]{20,128}$/;

export function isHandoffPath(pathname: string | null | undefined): boolean {
  return HANDOFF_PATHNAME.test(pathname ?? "");
}

export function localePath(locale: string, path: string): string {
  return locale === "en" ? `/en${path}` : path;
}

/** The server's `return_path`, re-checked. Anything doubtful goes to /check-in. */
export function handoffReturnPath(raw: string | null | undefined): string {
  const safe = sanitizeAuthReturnPath(raw);
  if (!safe) return "/check-in";
  const bare = safe.split(/[?#]/, 1)[0]!;
  if (/\\|[\u0000-\u001f\u007f]|\/\/|(?:^|\/)\.\.?(?:\/|$)|%2e|%2f|%5c/i.test(bare)) return "/check-in";
  return safe;
}

export function readHandoffToken(href: string): string | null {
  try {
    const url = new URL(href);
    const token =
      new URLSearchParams(url.hash.slice(1)).get("t") ?? url.searchParams.get("t") ?? "";
    return TOKEN.test(token) ? token : null;
  } catch {
    return null;
  }
}

export function handoffUrl(origin: string, locale: string, token: string): string {
  return `${origin}${localePath(locale, HANDOFF_PATH)}#t=${token}`;
}

/** Opens `url` in Chrome from an Android WebView. No fallback URL: it would carry the token. */
export function chromeIntentHref(url: string): string {
  const { protocol, host, pathname, hash } = new URL(url);
  const token = new URLSearchParams(hash.slice(1)).get("t");
  const query = token ? `?t=${token}` : "";
  return `intent://${host}${pathname}${query}#Intent;scheme=${protocol.slice(0, -1)};package=com.android.chrome;end`;
}

/** Undocumented Apple scheme (`x-safari-https://`). */
export function safariHref(url: string): string {
  return url.replace(/^http(s?):\/\//, "x-safari-http$1://");
}

export type ExternalOpener = {
  href: string;
  /** False where reports say the app often swallows the link: menu steps lead. */
  primary: boolean;
};

/**
 * A one-tap way out, where one is reported to work. iOS has none for TikTok,
 * Zalo or Messenger, so those get the menu steps only.
 */
export function externalOpener(input: {
  app: InAppBrowser;
  os: MobileOs;
  userAgent: string;
  url: string;
}): ExternalOpener | null {
  if (input.os === "android") {
    return { href: chromeIntentHref(input.url), primary: input.app !== "tiktok" };
  }
  if (input.os === "ios" && input.app === "facebook" && iosMajorVersion(input.userAgent) >= 17) {
    return { href: safariHref(input.url), primary: true };
  }
  return null;
}
