/** True when this pick tried to add more than the remaining onboarding photo slots. */
export function shouldShowMaxPhotosHint(input: {
  beforeCount: number;
  maxPhotos: number;
  filesSelected: number;
  replace: boolean;
  rejectedSet: boolean;
  /** Replacing one staged photo in place (retake) — count unchanged, never max hint. */
  replaceSingleAtIndex?: number;
}): boolean {
  if (input.replaceSingleAtIndex != null) {
    return input.filesSelected > 1;
  }
  const effectiveBefore = input.replace || input.rejectedSet ? 0 : input.beforeCount;
  if (input.replace || input.rejectedSet) {
    return input.filesSelected > input.maxPhotos;
  }
  if (effectiveBefore >= input.maxPhotos) {
    return input.filesSelected > 0;
  }
  const remaining = input.maxPhotos - effectiveBefore;
  return input.filesSelected > remaining;
}