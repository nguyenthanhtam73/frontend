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