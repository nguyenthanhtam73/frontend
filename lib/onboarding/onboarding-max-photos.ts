/** True when the user tried to add more photos than the onboarding cap allows. */
export function onboardingMaxPhotosRejected(input: {
  beforeCount: number;
  maxPhotos: number;
  filesSelected: number;
  replace: boolean;
  rejectedSet: boolean;
}): boolean {
  if (input.replace || input.rejectedSet) return false;
  if (input.beforeCount >= input.maxPhotos) return true;
  const remaining = Math.max(0, input.maxPhotos - input.beforeCount);
  return input.filesSelected > remaining;
}