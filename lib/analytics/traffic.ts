/**
 * Anonymous traffic events for `POST /api/v1/analytics/events`
 * (nguyenthanhtam73/backend PR #115).
 *
 * Fire-and-forget: nothing here throws or is awaited. Events leave the browser
 * only from the production site, so local dev and previews are not counted.
 */

import { currentTouch, getFirstTouch, sanitizePath } from "@/lib/analytics/first-touch";
import { apiBaseUrl } from "@/lib/api";
import { getAccessToken } from "@/lib/auth-token";
import { GUIDE_CLIMATE_HUB_PATH, GUIDE_SLUGS } from "@/lib/guides/types";
import type { IngredientId } from "@/lib/tools/compatibility/engine";
import { APEX_ORIGIN, WWW_HOST } from "@/lib/www-redirect";

export const VISIT_SENT_STORAGE_KEY = "dadiary_visit_sent_v1";

const PRODUCTION_HOSTS: readonly string[] = [new URL(APEX_ORIGIN).hostname, WWW_HOST];

const GUIDE_PATHS: ReadonlySet<string> = new Set([
  "/guides",
  GUIDE_CLIMATE_HUB_PATH,
  ...GUIDE_SLUGS.map((slug) => `/guides/${slug}`),
]);

let visitSent = false;
const reportedPairs = new Set<string>();

export function shouldSendTraffic(): boolean {
  if (process.env.NODE_ENV !== "production") return false;
  if (typeof window === "undefined") return false;
  return PRODUCTION_HOSTS.includes(window.location.hostname);
}

function send(body: Record<string, string>): void {
  try {
    const url = `${apiBaseUrl.replace(/\/$/, "")}/api/v1/analytics/events`;
    // A plain string goes as text/plain, which needs no CORS preflight.
    const data = JSON.stringify(body);
    if (typeof navigator.sendBeacon === "function" && navigator.sendBeacon(url, data)) return;
    void fetch(url, { method: "POST", body: data, keepalive: true, credentials: "omit" }).catch(
      () => {},
    );
  } catch {
    /* analytics must never affect the page */
  }
}

function sendWithFirstTouch(event: string, fields: Record<string, string>): void {
  if (!shouldSendTraffic()) return;
  send({ event, ...getFirstTouch(), ...fields });
}

/** Once per browser session (tab), with this session's entry page and referrer. */
export function trackVisit(): void {
  if (!shouldSendTraffic() || visitSent) return;
  visitSent = true;
  try {
    if (window.sessionStorage.getItem(VISIT_SENT_STORAGE_KEY)) return;
    window.sessionStorage.setItem(VISIT_SENT_STORAGE_KEY, "1");
  } catch {
    /* without storage, once per page load */
  }
  try {
    send({ event: "visit", ...currentTouch() });
  } catch {
    /* analytics must never affect the page */
  }
}

export function trackGuideView(pathname: string): void {
  const path = sanitizePath(pathname);
  const bare = path.replace(/^\/en(?=\/)/, "").replace(/(?<=.)\/$/, "");
  if (!GUIDE_PATHS.has(bare)) return;
  sendWithFirstTouch("guide_view", { path });
}

/** Free ingredient picker only. Each unordered pair counts once per page load. */
export function trackToolUse(a: IngredientId, b: IngredientId): void {
  const pair = [a, b].sort().join("+");
  if (reportedPairs.has(pair)) return;
  reportedPairs.add(pair);
  sendWithFirstTouch("tool_use", { ingredient_a: a, ingredient_b: b });
}

/**
 * A link to /register, or an element marked `data-signup-cta` (the "start"
 * buttons that lead into the guest funnel ending at signup).
 */
export function isSignupCta(element: Element): boolean {
  if (element.getAttribute("data-signup-cta") !== null) return true;
  const href = element.getAttribute("href");
  return href !== null && /^(?:\/en)?\/register\/?(?:[?#]|$)/.test(href);
}

/** Signed-in clicks are not signups, so they are not counted. */
export function trackSignupCtaClick(pathname: string): void {
  try {
    if (getAccessToken()) return;
  } catch {
    /* treat unreadable storage as signed out */
  }
  sendWithFirstTouch("signup_cta_click", { path: sanitizePath(pathname) });
}

export function resetTrafficForTest(): void {
  visitSent = false;
  reportedPairs.clear();
}
