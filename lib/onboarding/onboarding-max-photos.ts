/** True when this pick tried to add more than the remaining onboarding photo slots. */
export function shouldShowMaxPhotosHint(input: {
  beforeCount: number;
  maxPhotos: number;
  filesSelected: number;
  replace: boolean;
  rejectedSet: boolean;
}): boolean {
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

/** Photos stored after append/replace (images only; matches append slice cap). */
export function photosAfterSelection(input: {
  beforeCount: number;
  maxPhotos: number;
  filesSelected: number;
  replace: boolean;
  rejectedSet: boolean;
}): number {
  const effectiveBefore = input.replace || input.rejectedSet ? 0 : input.beforeCount;
  const limit =
    input.replace || input.rejectedSet
      ? input.maxPhotos
      : Math.max(0, input.maxPhotos - effectiveBefore);
  const added = Math.min(input.filesSelected, limit);
  return effectiveBefore + added;
}

/** Hint flag mirrored from onboarding-flow (start clears; overflow sets; count&lt;max clears). */
export function maxPhotosHintReducer(
  hint: boolean,
  event:
    | { type: "select_start" }
    | { type: "select_end"; overflow: boolean }
    | { type: "count_changed"; count: number; max: number },
): boolean {
  if (event.type === "select_start") return false;
  if (event.type === "select_end") return event.overflow;
  if (event.type === "count_changed" && event.count < event.max) return false;
  return hint;
}