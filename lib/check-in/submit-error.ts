import { ApiError } from "@/lib/api-client";
import { CHECKIN_PHOTO_MAX_MB } from "@/lib/check-in/photo-upload-validation";
import type { PrepareCheckInPhotoError } from "@/lib/check-in/prepare-check-in-photo";

/** A translator bound to the `checkIn` namespace. */
type CheckInTranslate = (key: string, values?: Record<string, string | number>) => string;

/** Member-facing line for a failed POST /api/v1/skin-checks. */
export function skinCheckSubmitErrorText(err: unknown, skipMode: boolean, t: CheckInTranslate): string {
  if (!(err instanceof ApiError)) return t("submitErrorNetwork");
  const code = err.code ?? "";
  const status = err.status ?? 0;
  if (err.kind === "unauthorized") return t("needAuth");
  if (status === 413 || code === "file_too_large") {
    return t("photoErrorTooLargeShort", { maxMb: CHECKIN_PHOTO_MAX_MB });
  }
  if (code === "invalid_image") return t("photoErrorHeicConvert");
  if (code === "moderation_failed") return t("photoErrorModeration");
  if (code === "missing_images" && skipMode) return t("submitErrorMissingImages");
  if (err.kind === "rate_limited" || code === "rate_limited") return t("submitErrorRateLimited");
  if (err.kind === "forbidden" && (code === "feature_denied" || code === "premium_required")) {
    return t("photoAngleLockedHint");
  }
  if (err.kind === "server" || err.kind === "network" || err.kind === "timeout" || err.kind === "offline") {
    return t("submitErrorNetwork");
  }
  return t("submitErrorGeneric", {
    detail: err.serverMessage || t("submitErrorUnknown"),
  });
}

/** Member-facing line for a photo that could not be prepared for upload. */
export function checkInPhotoErrorText(code: PrepareCheckInPhotoError, t: CheckInTranslate): string {
  switch (code) {
    case "empty":
      return t("photoErrorEmpty");
    case "too_large":
      return t("photoErrorTooLargeShort", { maxMb: CHECKIN_PHOTO_MAX_MB });
    case "heic_convert_failed":
      return t("photoErrorHeicConvert");
    case "decode_failed":
      return t("photoErrorDecodeFailed");
    case "invalid_type":
      return t("photoErrorInvalidTypeShort");
    default: {
      const _exhaustive: never = code;
      return _exhaustive;
    }
  }
}
