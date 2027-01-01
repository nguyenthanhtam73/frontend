import { compressPhotoFile, type CompressPhotoOptions } from "@/lib/onboarding/compress-photo";

export const BOTTLE_PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
export const BOTTLE_PHOTO_MAX_EDGE = 1280;
export const BOTTLE_PHOTO_QUALITY = 0.8;
/** Backend rejects anything larger. */
export const BOTTLE_PHOTO_MAX_BYTES = 2 * 1024 * 1024;

export type BottlePhotoError = "invalid_type" | "unreadable" | "too_large";

const BOTTLE_ENCODE_OPTIONS: CompressPhotoOptions = {
  maxEdge: BOTTLE_PHOTO_MAX_EDGE,
  quality: BOTTLE_PHOTO_QUALITY,
};

/** Second pass only when the first JPEG still exceeds the upload cap — always from the original `file`. */
const BOTTLE_OVERSIZE_FALLBACK: CompressPhotoOptions = {
  maxEdge: 1024,
  quality: 0.7,
};

function isAcceptedType(file: File): boolean {
  if (file.type) return BOTTLE_PHOTO_ACCEPT.split(",").includes(file.type.toLowerCase());
  return /\.(jpe?g|png|webp)$/iu.test(file.name);
}

/** Re-encodes a label photo to a small upright JPEG before it is uploaded. */
export async function prepareBottlePhoto(
  file: File,
  compress: typeof compressPhotoFile = compressPhotoFile,
): Promise<{ file: File } | { error: BottlePhotoError }> {
  if (file.size <= 0) return { error: "unreadable" };
  if (!isAcceptedType(file)) return { error: "invalid_type" };
  const shared: CompressPhotoOptions = {
    allowSkip: false,
    orientFromExif: true,
    background: "#ffffff",
    fallbackBaseName: "label",
  };
  try {
    const encoded = await compress(file, { ...BOTTLE_ENCODE_OPTIONS, ...shared });
    if (encoded.size <= BOTTLE_PHOTO_MAX_BYTES) return { file: encoded };
    const retry = await compress(file, { ...BOTTLE_OVERSIZE_FALLBACK, ...shared });
    if (retry.size <= BOTTLE_PHOTO_MAX_BYTES) return { file: retry };
    return { error: "too_large" };
  } catch {
    return { error: "unreadable" };
  }
}
