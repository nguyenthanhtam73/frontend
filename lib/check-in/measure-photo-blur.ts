import { readPhotoAnalysisSample } from "./photo-analysis-sample";
import { scorePhotoSharpness } from "./photo-sharpness";

/**
 * Give up rather than leave the user waiting. The photo is already on screen;
 * a late or failed sample just skips the warning.
 */
export const PHOTO_BLUR_MEASURE_TIMEOUT_MS = 1_200;

export { PHOTO_BLUR_RESIZE_MIN_BYTES, blurDecodeOptions } from "./photo-analysis-sample";

export type PhotoBlurMeasurement = {
  /** Contrast-normalized Laplacian variance. Higher = sharper. */
  score: number;
  blurry: boolean;
};

function measurementFromSample(
  sample: NonNullable<Awaited<ReturnType<typeof readPhotoAnalysisSample>>>,
): PhotoBlurMeasurement | null {
  const scored = scorePhotoSharpness(sample.data, sample.width, sample.height);
  if (!scored) return null;
  return { score: scored.score, blurry: scored.blurry };
}

/**
 * Score one photo. Returns null on any failure, timeout, or unreadable frame
 * so the check-in flow can continue as if the check was not there.
 * Never throws.
 */
export async function measurePhotoBlur(
  file: Blob,
  timeoutMs = PHOTO_BLUR_MEASURE_TIMEOUT_MS,
): Promise<PhotoBlurMeasurement | null> {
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
    return measurementFromSample(sample);
  } catch {
    return null;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}