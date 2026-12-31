/** True when a pending retake would route the next file pick to in-place replace. */
export function hasPendingOnboardingRetake(retakeIndex: number | null): boolean {
  return retakeIndex != null;
}

/**
 * Normal library/camera picks append (or batch-replace). They must never
 * honor a stale retake index left after cancel.
 */
export function shouldAppendOnNormalOnboardingPick(retakeIndex: number | null): boolean {
  return !hasPendingOnboardingRetake(retakeIndex);
}