import {
  isUprightUploadOrientation,
  jpegExifOrientationValue,
  readJpegExifOrientationFromFile,
  type JpegExifOrientationRead,
} from "@/lib/photos/jpeg-exif-orientation";

/** Resolve EXIF orientation for a file about to be uploaded. */
export async function exifOrientationForUpload(file: File): Promise<number | null> {
  const mime = file.type.toLowerCase();
  const looksJpeg =
    mime === "image/jpeg" || mime === "image/jpg" || /\.jpe?g$/iu.test(file.name);
  if (!looksJpeg) return null;
  const read = await readJpegExifOrientationFromFile(file);
  return jpegExifOrientationValue(read);
}

export function canUploadOriginalBytes(mime: string, exifOrientation: number | null): boolean {
  return isUprightUploadOrientation(mime, exifOrientation);
}

export function shouldSkipReencodeWithOrientation(input: {
  mime: string;
  byteSize: number;
  longEdge: number | null;
  maxEdge: number;
  skipUnderBytes: number;
  skipOnlyJpeg: boolean;
  allowSkip: boolean;
  exifOrientation: number | null;
}): boolean {
  if (!input.allowSkip) return false;
  if (input.skipOnlyJpeg && input.mime !== "image/jpeg") return false;
  if (input.longEdge == null || input.longEdge < 1) return false;
  if (input.byteSize <= 0) return false;
  if (!canUploadOriginalBytes(input.mime, input.exifOrientation)) return false;
  return input.byteSize <= input.skipUnderBytes && input.longEdge <= input.maxEdge;
}

export type { JpegExifOrientationRead };