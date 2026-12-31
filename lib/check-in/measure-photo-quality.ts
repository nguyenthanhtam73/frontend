import { readPhotoAnalysisSample } from "./photo-analysis-sample";
import { scorePhotoBrightness } from "./photo-brightness";
import {
  pickPhotoQualityReason,
  type PhotoQualityReason,
} from "./photo-quality-reason";
import { brightnessQualityFlags } from "./photo-brightness";
import { isBlurrySharpnessScore, scorePhotoSharpness } from "./photo-sharpness";

export const PHOTO_QUALITY_MEASURE_TIMEOUT_MS = 1_800;

export type PhotoQualityMeasurement = {
  primaryReason: PhotoQualityReason;
  /** Blur score when blur fired; otherwise 0. */
  blurScore: number;
};

/** Classify using the same thresholds as {@link measurePhotoQuality} on a 320px sample. */
export function classifyPhotoQualityFromMeasuredStats(input: {
  centerMean: number;
  centerP95: number;
  borderMean: number;
  blurScore: number;
}): PhotoQualityReason | null {
  const { tooDark, backlit } = brightnessQualityFlags(
    input.centerMean,
    input.centerP95,
    input.borderMean,
  );
  return pickPhotoQualityReason({
    tooDark,
    backlit,
    blur: isBlurrySharpnessScore(input.blurScore),
  });
}

/**
 * On-device photo quality for check-in / onboarding picks.
 * Never throws; null means no warning.
 */
export async function measurePhotoQuality(
  file: Blob,
  timeoutMs = PHOTO_QUALITY_MEASURE_TIMEOUT_MS,
): Promise<PhotoQualityMeasurement | null> {
  if (!file || file.size <= 0) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const sample = await Promise.race([
      readPhotoAnalysisSample(file),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs);
      }),
    ]);
    if (!sample) return null;

    const blur = scorePhotoSharpness(sample.data, sample.width, sample.height);
    const bright = scorePhotoBrightness(sample.data, sample.width, sample.height);

    const primaryReason = pickPhotoQualityReason({
      blur: blur?.blurry === true,
      tooDark: bright?.tooDark === true,
      backlit: bright?.backlit === true,
    });
    if (!primaryReason) return null;
    return {
      primaryReason,
      blurScore: blur?.score ?? 0,
    };
  } catch {
    return null;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/** Stable per-file key for analytics dedupe. */
export function photoQualityDedupeKey(file: File | Blob, fallbackUrl?: string): string {
  if (file instanceof File) {
    return `f:${file.name}:${file.size}:${file.lastModified}`;
  }
  return fallbackUrl ? `u:${fallbackUrl}` : `b:${file.size}:${Date.now()}`;
}