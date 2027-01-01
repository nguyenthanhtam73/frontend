import {
  CHECKIN_PHOTO_JPEG_QUALITY,
  CHECKIN_PHOTO_MAX_EDGE,
  CHECKIN_PHOTO_SKIP_UNDER_BYTES,
} from "../lib/check-in/prepare-check-in-photo";
import {
  ONBOARDING_PHOTO_JPEG_QUALITY,
  ONBOARDING_PHOTO_MAX_EDGE,
  ONBOARDING_PHOTO_SKIP_UNDER_BYTES,
  compressPhotoFile,
} from "../lib/onboarding/compress-photo";

export type CompressMeasure = {
  bytes: number;
  width: number;
  height: number;
};

async function outputDimensions(file: File): Promise<{ width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  try {
    return { width: bitmap.width, height: bitmap.height };
  } finally {
    bitmap.close();
  }
}

async function measure(
  bytes: Uint8Array,
  name: string,
  mode: "checkin" | "onboarding",
): Promise<CompressMeasure> {
  const file = new File([new Uint8Array(bytes)], name, { type: "image/jpeg" });
  const options =
    mode === "checkin"
      ? {
          maxEdge: CHECKIN_PHOTO_MAX_EDGE,
          quality: CHECKIN_PHOTO_JPEG_QUALITY,
          skipUnderBytes: CHECKIN_PHOTO_SKIP_UNDER_BYTES,
          skipOnlyJpeg: false,
          allowSkip: true,
          orientFromExif: true,
          fallbackIfNotSmaller: true,
        }
      : {
          maxEdge: ONBOARDING_PHOTO_MAX_EDGE,
          quality: ONBOARDING_PHOTO_JPEG_QUALITY,
          skipUnderBytes: ONBOARDING_PHOTO_SKIP_UNDER_BYTES,
          skipOnlyJpeg: true,
          allowSkip: true,
          orientFromExif: true,
          fallbackIfNotSmaller: false,
        };

  const out = await compressPhotoFile(file, options);
  const dims = await outputDimensions(out);
  return { bytes: out.size, width: dims.width, height: dims.height };
}

export async function measureCheckIn(bytes: Uint8Array, name: string): Promise<CompressMeasure> {
  return measure(bytes, name, "checkin");
}

export async function measureOnboarding(bytes: Uint8Array, name: string): Promise<CompressMeasure> {
  return measure(bytes, name, "onboarding");
}