export const PHOTO_QUALITY_REASONS = ["too_dark", "backlit", "blur"] as const;

export type PhotoQualityReason = (typeof PHOTO_QUALITY_REASONS)[number];

export type PhotoQualityFlags = {
  tooDark?: boolean;
  backlit?: boolean;
  blur?: boolean;
};

/** Most important single reason for the one-line notice. */
export function pickPhotoQualityReason(flags: PhotoQualityFlags): PhotoQualityReason | null {
  if (flags.tooDark) return "too_dark";
  if (flags.backlit) return "backlit";
  if (flags.blur) return "blur";
  return null;
}