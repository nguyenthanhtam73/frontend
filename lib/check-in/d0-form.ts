import {
  hasNeverCheckedIn,
  type FirstCheckInStreakHint,
} from "@/lib/activation/first-check-in";
import { isSkipModeReady } from "@/lib/check-in/check-in-submit";

/**
 * D0 / never_checked_in check-in UX: guests and signed-in users with zero
 * completed server check-ins. After a successful first check-in in this
 * session, compact D0 chrome turns off even if streak has not refetched yet.
 */
export function isNeverCheckedInCheckIn(input: {
  streak: FirstCheckInStreakHint | null | undefined;
  completedThisSession?: boolean;
}): boolean {
  if (input.completedThisSession) return false;
  return hasNeverCheckedIn(input.streak);
}

/**
 * A first no-photo check-in can be sent without picking anything: keep an
 * existing tag or note, otherwise use the canned note so skip mode is ready.
 */
export function userNoteForD0SkipSubmit(input: {
  conditions: readonly string[];
  symptoms: readonly string[];
  userNote: string;
  cannedNote: string;
}): string {
  if (isSkipModeReady(input)) return input.userNote;
  return input.cannedNote;
}
