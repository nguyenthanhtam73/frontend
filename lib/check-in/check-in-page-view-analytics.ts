import { hasNeverCheckedIn } from "@/lib/activation/first-check-in";
import type { CheckInFunnelContext } from "@/lib/analytics/funnel-events";
import type { FirstCheckInStreakHint } from "@/lib/activation/first-check-in";

export type CheckInPageViewAnalyticsInput = {
  privacyHydrated: boolean;
  authResolved: boolean;
  signedIn: boolean;
  streakReady: boolean;
  streak: FirstCheckInStreakHint | null | undefined;
  skipFaceCapture: boolean;
};

/** null — not ready to send yet. */
export function buildCheckInPageViewPayload(
  input: CheckInPageViewAnalyticsInput,
): CheckInFunnelContext | null {
  if (!input.privacyHydrated) return null;
  if (!input.authResolved) return null;
  if (input.signedIn && !input.streakReady) return null;

  return {
    never_checked_in: hasNeverCheckedIn(input.streak),
    skip_mode: input.skipFaceCapture,
    signed_in: input.signedIn,
  };
}