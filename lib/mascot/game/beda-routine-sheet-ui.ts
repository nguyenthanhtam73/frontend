/** When true, the sheet must show load-error + Thử lại and hide create/onboarding UI. */
export function routineSheetLoadFailed(input: {
  routineLoadError?: boolean;
  profileLoadError?: boolean;
  routineLoading?: boolean;
  profileLoading?: boolean;
}): boolean {
  if (input.routineLoading || input.profileLoading) return false;
  return Boolean(input.routineLoadError || input.profileLoadError);
}

export function routineSheetMayCreate(input: {
  routineLoadError?: boolean;
  profileLoadError?: boolean;
  routineLoading?: boolean;
  profileLoading?: boolean;
}): boolean {
  return !routineSheetLoadFailed(input);
}