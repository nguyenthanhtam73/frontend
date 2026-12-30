/** Takes the handoff token off the URL before anything else can read it. */

import { isHandoffPath, readHandoffToken } from "@/lib/handoff/links";

type HandoffWindow = Window & { __dadiaryHandoffToken?: string };

/**
 * Runs in `<head>` while the HTML is still parsing, so it is ahead of React,
 * analytics and pixels. Keeps only `next` on the URL.
 */
export const HANDOFF_CAPTURE_SCRIPT = `(function(){try{var l=window.location;if(!/^\\/(?:(?:en|vi)\\/)?handoff\\/?$/.test(l.pathname))return;var q=new URLSearchParams(l.search);var t=new URLSearchParams(l.hash.slice(1)).get("t")||q.get("t");if(t)window.__dadiaryHandoffToken=t;var n=q.get("next");var s=n?"?next="+encodeURIComponent(n):"";if(l.hash||l.search!==s)window.history.replaceState(null,"",l.pathname+s)}catch(e){}})();`;

let held: string | null = null;

/** The token this document was opened with. Kept in memory only. */
export function takeHandoffToken(): string | null {
  const w = window as HandoffWindow;
  const fromUrl = readHandoffToken(window.location.href);
  const captured = w.__dadiaryHandoffToken
    ? readHandoffToken(`https://x/#t=${encodeURIComponent(w.__dadiaryHandoffToken)}`)
    : null;
  delete w.__dadiaryHandoffToken;
  held = fromUrl ?? captured ?? held;
  if (fromUrl) stripHandoffToken();
  void forgetCachedHandoffPage();
  return held;
}

export function stripHandoffToken(): void {
  const { pathname, search } = window.location;
  if (!isHandoffPath(pathname)) return;
  const next = new URLSearchParams(search).get("next");
  window.history.replaceState(null, "", next ? `${pathname}?next=${encodeURIComponent(next)}` : pathname);
}

export function resetHandoffTokenForTest(): void {
  held = null;
}

/** A service worker from before this page existed may have cached `?t=` URLs. */
async function forgetCachedHandoffPage(): Promise<void> {
  try {
    if (typeof caches === "undefined") return;
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      await cache.delete(window.location.pathname, { ignoreSearch: true });
    }
  } catch {
    // Cache Storage unavailable.
  }
}
