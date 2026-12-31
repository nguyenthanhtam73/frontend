export const PHOTO_QUALITY_REASONS = [
  "no_face",
  "face_small",
  "too_dark",
  "backlit",
  "blur",
] as const;

export type PhotoQualityReason = (typeof PHOTO_QUALITY_REASONS)[number];

export type PhotoQualityFlags = {
  noFace?: boolean;
  faceSmall?: boolean;
  tooDark?: boolean;
  backlit?: boolean;
  blur?: boolean;
};

/** Most important single reason for the one-line notice. */
export function pickPhotoQualityReason(flags: PhotoQualityFlags): PhotoQualityReason | null {
  if (flags.noFace) return "no_face";
  if (flags.faceSmall) return "face_small";
  if (flags.tooDark) return "too_dark";
  if (flags.backlit) return "backlit";
  if (flags.blur) return "blur";
  return null;
}