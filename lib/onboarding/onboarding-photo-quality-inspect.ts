export type OnboardingStagedPhoto = { file: File; preview: string };

/** After a batch of photos lands in the store, which need async quality inspection. */
export type OnboardingPhotoQualityInspectMode = "append" | "replace_set";

export function onboardingPhotosNeedingQualityInspect(
  photos: readonly OnboardingStagedPhoto[],
  beforeCount: number,
  mode: OnboardingPhotoQualityInspectMode,
): readonly OnboardingStagedPhoto[] {
  if (mode === "replace_set") return photos;
  return photos.slice(beforeCount);
}

export function forEachOnboardingPhotoQualityInspect(
  photos: readonly OnboardingStagedPhoto[],
  beforeCount: number,
  mode: OnboardingPhotoQualityInspectMode,
  inspect: (file: File, preview: string) => void,
): void {
  for (const p of onboardingPhotosNeedingQualityInspect(photos, beforeCount, mode)) {
    inspect(p.file, p.preview);
  }
}

/** Resolve retake target after warnings or measurements change index ordering. */
export function resolveOnboardingRetakeIndex(
  photos: readonly { preview: string }[],
  previewKey: string | null,
): number | null {
  if (!previewKey) return null;
  const index = photos.findIndex((p) => p.preview === previewKey);
  return index >= 0 ? index : null;
}