import { readPhotoAnalysisSample } from "./photo-analysis-sample";
import { scorePhotoBrightness } from "./photo-brightness";
import { detectFaceOnSample } from "./mediapipe-face-detect";
import {
  pickPhotoQualityReason,
  type PhotoQualityReason,
} from "./photo-quality-reason";
import { scorePhotoSharpness } from "./photo-sharpness";

export const PHOTO_QUALITY_MEASURE_TIMEOUT_MS = 1_800;

export type PhotoQualityMeasurement = {
  primaryReason: PhotoQualityReason;
  /** Blur score when blur fired; otherwise 0. */
  blurScore: number;
};

export type MeasurePhotoQualityOptions = {
  /** Angle / close-up / zone shots: brightness + blur only. */
  skipFaceCheck?: boolean;
};

/**
 * On-device photo quality for check-in / onboarding picks.
 * Never throws; null means no warning.
 */
export function readScreenshotStubReason(): PhotoQualityReason | null {
  if (typeof window === "undefined") return null;
  try {
    const v = sessionStorage.getItem("dadiary_a3_shot_reason")?.trim();
    if (
      v === "no_face" ||
      v === "face_small" ||
      v === "too_dark" ||
      v === "backlit" ||
      v === "blur"
    ) {
      return v;
    }
  } catch {
    /* ignore */
  }
  return null;
}

export async function measurePhotoQuality(
  file: Blob,
  options: MeasurePhotoQualityOptions = {},
  timeoutMs = PHOTO_QUALITY_MEASURE_TIMEOUT_MS,
): Promise<PhotoQualityMeasurement | null> {
  const stub = readScreenshotStubReason();
  if (stub) {
    return { primaryReason: stub, blurScore: stub === "blur" ? 0.05 : 0 };
  }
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

    const parts: Parameters<typeof pickPhotoQualityReason>[0] = {
      blur: blur?.blurry === true,
      tooDark: bright?.tooDark === true,
      backlit: bright?.backlit === true,
    };

    if (!options.skipFaceCheck) {
      const face = await detectFaceOnSample(sample);
      if (face.ok) {
        if (!face.present) parts.noFace = true;
        else if (face.tooSmall) parts.faceSmall = true;
      }
    }

    const primaryReason = pickPhotoQualityReason(parts);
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