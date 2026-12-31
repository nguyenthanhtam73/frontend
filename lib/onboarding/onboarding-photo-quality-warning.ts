import type { PhotoQualityMeasurement } from "@/lib/check-in/measure-photo-quality";
import type { PhotoQualityReason } from "@/lib/check-in/photo-quality-reason";

export type OnboardingPhotoQualityWarningEntry = {
  reason: PhotoQualityReason;
  dismissed: boolean;
};

/** Keyed by staged photo `preview` URL. */
export type OnboardingPhotoQualityWarnings = Record<
  string,
  OnboardingPhotoQualityWarningEntry
>;

export type OnboardingPhotoQualityNotice = {
  photoKey: string;
  index: number;
  reason: PhotoQualityReason;
};

export function pruneOnboardingPhotoQualityWarnings(
  warnings: OnboardingPhotoQualityWarnings,
  photos: readonly { preview: string }[],
): OnboardingPhotoQualityWarnings {
  const live = new Set(photos.map((p) => p.preview));
  let changed = false;
  const next: OnboardingPhotoQualityWarnings = {};
  for (const [key, entry] of Object.entries(warnings)) {
    if (!live.has(key)) {
      changed = true;
      continue;
    }
    next[key] = entry;
  }
  return changed ? next : warnings;
}

export function applyOnboardingPhotoQualityInspect(
  warnings: OnboardingPhotoQualityWarnings,
  preview: string,
  measurement: PhotoQualityMeasurement | null,
): OnboardingPhotoQualityWarnings {
  const next = { ...warnings };
  if (measurement) {
    next[preview] = { reason: measurement.primaryReason, dismissed: false };
  } else {
    delete next[preview];
  }
  return next;
}

export function removeOnboardingPhotoQualityWarning(
  warnings: OnboardingPhotoQualityWarnings,
  preview: string,
): OnboardingPhotoQualityWarnings {
  if (!warnings[preview]) return warnings;
  const next = { ...warnings };
  delete next[preview];
  return next;
}

export function dismissOnboardingPhotoQualityWarning(
  warnings: OnboardingPhotoQualityWarnings,
  preview: string,
): OnboardingPhotoQualityWarnings {
  const entry = warnings[preview];
  if (!entry || entry.dismissed) return warnings;
  return { ...warnings, [preview]: { ...entry, dismissed: true } };
}

/** First staged photo (by index) with a non-dismissed warning. */
export function pickOnboardingPhotoQualityNotice(
  photos: readonly { preview: string }[],
  warnings: OnboardingPhotoQualityWarnings,
): OnboardingPhotoQualityNotice | null {
  for (let index = 0; index < photos.length; index++) {
    const photoKey = photos[index]!.preview;
    const entry = warnings[photoKey];
    if (entry && !entry.dismissed) {
      return { photoKey, index, reason: entry.reason };
    }
  }
  return null;
}