/** iPhone / iPad checks for the Add to Home Screen guidance. */

/** True on iPhone/iPad/iPod — including iPadOS 13+ that masquerades as macOS. */
export function isIosDevice(): boolean {
  if (typeof navigator === "undefined" || typeof document === "undefined") return false;
  const ua = navigator.userAgent || "";
  // Three-pronged check for robustness:
  //  1. classic iOS UA,
  //  2. iPadOS 13+ that reports a desktop macOS UA (distinguished by touch),
  //  3. a touch-capable fallback for cases where the UA is stripped/spoofed.
  // The Safari-only capability gate (isPwaCapableIosBrowser) prevents this
  // broad touch fallback from ever firing on non-Apple devices (e.g. Android).
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ||
    "ontouchend" in document
  );
}

/** True when the PWA is already launched from the home screen. */
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia?.("(display-mode: standalone)").matches) return true;
  // iOS Safari exposes standalone launches on the legacy navigator flag.
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true;
}

/** Parses the major/minor iOS version from the UA, e.g. "OS 16_4" → [16, 4]. */
function iosVersion(): [number, number] | null {
  const match = /OS (\d+)_(\d+)/.exec(navigator.userAgent || "");
  if (!match) return null;
  return [Number(match[1]), Number(match[2])];
}

/**
 * Safari can always add to the home screen. Chrome (CriOS), Firefox (FxiOS)
 * and Edge (EdgiOS) on iOS only gained the feature in iOS 16.4, so gate those.
 */
export function isPwaCapableIosBrowser(): boolean {
  const ua = navigator.userAgent || "";
  // Android UAs also contain "Safari"; never treat them as an iOS browser.
  if (/android/i.test(ua)) return false;
  const isSafari = /^((?!crios|fxios|edgios|opios).)*safari/i.test(ua);
  if (isSafari) return true;

  const version = iosVersion();
  if (!version) return false;
  const [major, minor] = version;
  return major > 16 || (major === 16 && minor >= 4);
}
