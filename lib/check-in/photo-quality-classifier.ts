import {
  PHOTO_BACKLIT_BORDER_MEAN_MIN,
  PHOTO_BACKLIT_LUMA_DELTA,
  PHOTO_DARK_CENTER_MEAN_MAX,
  PHOTO_DARK_CENTER_P95_MAX,
} from "./photo-brightness";
import {
  pickPhotoQualityReason,
  type PhotoQualityReason,
} from "./photo-quality-reason";
import { PHOTO_BLUR_SCORE_THRESHOLD } from "./photo-sharpness";

/** Inputs measured on the 320px analysis sample (product metrics table). */
export type PhotoQualityMetricInput = {
  centerMean: number;
  centerStd: number;
  borderMean: number;
  centerP95: number;
  blurScore: number;
};

export function isTooDarkFromMetrics(m: Pick<PhotoQualityMetricInput, "centerMean" | "centerP95">): boolean {
  return m.centerMean <= PHOTO_DARK_CENTER_MEAN_MAX && m.centerP95 < PHOTO_DARK_CENTER_P95_MAX;
}

export function isBacklitFromMetrics(
  m: Pick<PhotoQualityMetricInput, "centerMean" | "borderMean">,
  tooDark: boolean,
): boolean {
  if (tooDark) return false;
  return (
    m.borderMean - m.centerMean >= PHOTO_BACKLIT_LUMA_DELTA &&
    m.borderMean >= PHOTO_BACKLIT_BORDER_MEAN_MIN
  );
}

export function isBlurFromMetrics(blurScore: number): boolean {
  return Number.isFinite(blurScore) && blurScore < PHOTO_BLUR_SCORE_THRESHOLD;
}

/** Pure classifier for metrics fixtures and unit tests (priority: dark → backlit → blur). */
export function classifyPhotoQualityFromMetrics(
  m: PhotoQualityMetricInput,
): PhotoQualityReason | null {
  const tooDark = isTooDarkFromMetrics(m);
  const backlit = isBacklitFromMetrics(m, tooDark);
  const blur = isBlurFromMetrics(m.blurScore);
  return pickPhotoQualityReason({ tooDark, backlit, blur });
}