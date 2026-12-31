import type { PhotoQualityMeasurement } from "@/lib/check-in/measure-photo-quality";
import type { PhotoQualityReason } from "@/lib/check-in/photo-quality-reason";

export type OnboardingPhotoQualityWarning = {
  /** Stable per-staged-photo id (blob preview URL). */
  photoKey: string;
  index: number;
  reason: PhotoQualityReason;
  dismissed: boolean;
};

/** Apply an async quality measurement to staged-photo warning state. */
export function applyOnboardingPhotoQualityInspect(
  current: OnboardingPhotoQualityWarning | null,
  preview: string,
  index: number,
  measurement: PhotoQualityMeasurement | null,
): OnboardingPhotoQualityWarning | null {
  if (measurement) {
    return {
      photoKey: preview,
      index,
      reason: measurement.primaryReason,
      dismissed: false,
    };
  }
  if (current?.photoKey === preview) return null;
  return current;
}

/** Warning is shown only while the staged photo it refers to is still present. */
export function onboardingPhotoQualityWarningVisible(
  photos: readonly { preview: string }[],
  warning: OnboardingPhotoQualityWarning | null,
): OnboardingPhotoQualityWarning | null {
  if (!warning || warning.dismissed) return null;
  const index = photos.findIndex((p) => p.preview === warning.photoKey);
  if (index < 0) return null;
  return { ...warning, index };
}

/** Clear warning when the warned photo is removed or replaced (new preview URL). */
export function onboardingPhotoQualityWarningAfterPhotosChange(
  photos: readonly { preview: string }[],
  warning: OnboardingPhotoQualityWarning | null,
): OnboardingPhotoQualityWarning | null {
  if (!warning) return null;
  if (!photos.some((p) => p.preview === warning.photoKey)) return null;
  return warning;
}

/** Clear warning after a successful in-place retake (old preview URL is gone). */
export function onboardingPhotoQualityWarningAfterRetakeReplace(
  replacedPreviewKey: string,
  warning: OnboardingPhotoQualityWarning | null,
): OnboardingPhotoQualityWarning | null {
  if (!warning) return null;
  if (warning.photoKey === replacedPreviewKey) return null;
  return warning;
}