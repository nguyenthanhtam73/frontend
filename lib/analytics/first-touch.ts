/**
 * The first landing path and referrer domain seen in this browser.
 *
 * Contract: nguyenthanhtam73/backend PR #115. Query strings, fragments, invite
 * codes and everything but the referrer's hostname are dropped here, so they
 * are never stored or sent.
 */

import type { RegisterAttribution } from "@/lib/analytics/ad-attribution";

export const FIRST_TOUCH_STORAGE_KEY = "dadiary_first_touch_v1";

export type FirstTouch = {
  landing_path: string;
  /** Hostname only. Empty for a direct visit. */
  referrer: string;
};

const INVITE_PATH = /^((?:\/(?:en|vi))?\/(?:caro\/invite|be-da\/phong))\/.*$/;

/** Kept for the page's lifetime when storage cannot hold the first touch. */
let memory: FirstTouch | null = null;

export function sanitizePath(raw: string): string {
  const path = raw.split(/[?#]/, 1)[0] ?? "";
  if (!path.startsWith("/") || path.startsWith("//")) return "/";
  return path.replace(INVITE_PATH, "$1");
}

export function referrerHostname(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  try {
    return new URL(value.includes("://") ? value : `https://${value}`).hostname;
  } catch {
    return "";
  }
}

/** The page this document was opened on, when called before any client navigation. */
export function currentTouch(): FirstTouch {
  return {
    landing_path: sanitizePath(window.location.pathname),
    referrer: referrerHostname(document.referrer),
  };
}

function parseTouch(raw: string | null): FirstTouch | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<FirstTouch> | null;
    if (typeof value?.landing_path !== "string") return null;
    return {
      landing_path: sanitizePath(value.landing_path),
      referrer: typeof value.referrer === "string" ? referrerHostname(value.referrer) : "",
    };
  } catch {
    return null;
  }
}

/**
 * The stored first touch, recording the current page first when there is none.
 * Never overwrites one and never throws. Null only during SSR.
 */
export function getFirstTouch(): FirstTouch | null {
  if (typeof window === "undefined") return null;
  try {
    try {
      const storage = window.localStorage;
      const stored = parseTouch(storage.getItem(FIRST_TOUCH_STORAGE_KEY));
      if (stored) return stored;
      memory ??= currentTouch();
      storage.setItem(FIRST_TOUCH_STORAGE_KEY, JSON.stringify(memory));
    } catch {
      /* private mode, quota, or a storage getter that throws */
    }
    memory ??= currentTouch();
    return memory;
  } catch {
    return null;
  }
}

/** `attribution` for the register body: the ad params plus the first touch. */
export function withFirstTouch(
  attribution: RegisterAttribution | undefined,
): (RegisterAttribution & Partial<FirstTouch>) | undefined {
  const touch = getFirstTouch();
  if (!touch) return attribution;
  return {
    ...attribution,
    landing_path: touch.landing_path,
    ...(touch.referrer ? { referrer: touch.referrer } : {}),
  };
}

export function resetFirstTouchForTest(): void {
  memory = null;
}
