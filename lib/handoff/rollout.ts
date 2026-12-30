/** Browser handoff is off in production until opted in or globally enabled. */

export const HANDOFF_TEST_QUERY = "handoff_test";
export const HANDOFF_TEST_STORAGE_KEY = "dadiary_handoff_test";

/** Set `NEXT_PUBLIC_HANDOFF_ENABLED=true` at build time to enable for everyone. */
export function isHandoffGloballyEnabled(): boolean {
  return process.env.NEXT_PUBLIC_HANDOFF_ENABLED === "true";
}

/**
 * Runs in `<head>` on every page before React. Persists `?handoff_test=1` or `=0`
 * in this browser; the query can be dropped by redirects as long as this ran once.
 */
export const HANDOFF_OPT_IN_SCRIPT = `(function(){try{var q=new URLSearchParams(window.location.search).get("handoff_test");if(q==="1")localStorage.setItem("dadiary_handoff_test","1");else if(q==="0")localStorage.removeItem("dadiary_handoff_test");}catch(e){}})();`;

/** In-app test opt-in for this browser (ignored when globally enabled). */
export function readHandoffTestOptIn(): boolean {
  if (isHandoffGloballyEnabled()) return true;
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(HANDOFF_TEST_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

/** Prompts, `probeHandoff`, and `mintHandoff` from the in-app send UI. */
export function isHandoffPromptRolloutEnabled(): boolean {
  return readHandoffTestOptIn();
}

/** When false, Facebook/TikTok/Zalo keep main’s push, install and reminder behaviour. */
export function shouldSuppressInAppNudgesForHandoff(): boolean {
  return isHandoffPromptRolloutEnabled();
}

/** Check-in completed: hide the daily reminder clock only in-app while rollout is on. */
export function shouldHideCheckInDailyReminder(inApp: boolean, rolloutOn: boolean): boolean {
  return inApp && rolloutOn;
}
