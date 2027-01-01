/** EXIF Orientation tag on IFD0 (tag 0x0112). Values 1–8 per the spec; 1 is upright. */
export type JpegExifOrientation = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

const EXIF_ORIENTATION_TAG = 0x0112;
const DEFAULT_MAX_SCAN_BYTES = 65_536;

export type JpegExifOrientationRead =
  | { kind: "not_jpeg" }
  | { kind: "unknown" }
  | { kind: "upright"; orientation: 1 }
  | { kind: "rotated"; orientation: Exclude<JpegExifOrientation, 1> };

function isJpegMarker(bytes: Uint8Array): boolean {
  return bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8;
}

function readUint16(data: Uint8Array, offset: number, little: boolean): number {
  if (offset + 1 >= data.length) return 0;
  return little
    ? data[offset]! | (data[offset + 1]! << 8)
    : (data[offset]! << 8) | data[offset + 1]!;
}

function readUint32(data: Uint8Array, offset: number, little: boolean): number {
  if (offset + 3 >= data.length) return 0;
  return little
    ? data[offset]! |
        (data[offset + 1]! << 8) |
        (data[offset + 2]! << 16) |
        (data[offset + 3]! << 24)
    : (data[offset]! << 24) |
        (data[offset + 1]! << 16) |
        (data[offset + 2]! << 8) |
        data[offset + 3]!;
}

function normalizeOrientation(value: number): JpegExifOrientation | null {
  if (value >= 1 && value <= 8) return value as JpegExifOrientation;
  return null;
}

/** Read IFD0 `Orientation` from the TIFF payload inside the first Exif APP1 segment. */
function readOrientationFromTiff(
  data: Uint8Array,
  tiffStart: number,
  limit: number,
): JpegExifOrientation | null {
  if (tiffStart + 8 > limit) return null;
  const little =
    data[tiffStart] === 0x49 && data[tiffStart + 1] === 0x49
      ? true
      : data[tiffStart] === 0x4d && data[tiffStart + 1] === 0x4d
        ? false
        : null;
  if (little == null) return null;

  const ifd0 = tiffStart + readUint32(data, tiffStart + 4, little);
  if (ifd0 + 2 > limit) return null;
  const entries = readUint16(data, ifd0, little);
  for (let i = 0; i < entries; i++) {
    const entry = ifd0 + 2 + i * 12;
    if (entry + 12 > limit) return null;
    if (readUint16(data, entry, little) !== EXIF_ORIENTATION_TAG) continue;
    const type = readUint16(data, entry + 2, little);
    const count = readUint32(data, entry + 4, little);
    if (type !== 3 || count !== 1) return 1;
    const raw =
      readUint16(data, entry + 8, little) & 0xff ||
      readUint16(data, entry + 8, little) ||
      data[entry + 8]!;
    return normalizeOrientation(raw) ?? 1;
  }
  return 1;
}

/**
 * Parse the JPEG EXIF `Orientation` from at most `maxScanBytes` of the file.
 * Returns 1 when Exif exists but the tag is absent; `unknown` when the JPEG cannot be read safely.
 */
export function parseJpegExifOrientation(
  data: Uint8Array,
  maxScanBytes = DEFAULT_MAX_SCAN_BYTES,
): JpegExifOrientationRead {
  const limit = Math.min(data.length, maxScanBytes);
  if (!isJpegMarker(data.subarray(0, 2))) return { kind: "not_jpeg" };

  let offset = 2;
  while (offset + 4 <= limit) {
    if (data[offset] !== 0xff) return { kind: "unknown" };
    const marker = data[offset + 1]!;
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const segmentLength = readUint16(data, offset + 2, false);
    if (segmentLength < 2 || offset + 2 + segmentLength > limit) {
      return { kind: "unknown" };
    }
  if (marker === 0xe1) {
      const payloadStart = offset + 4;
      const header = data.subarray(payloadStart, payloadStart + 6);
      if (
        header.length === 6 &&
        header[0] === 0x45 &&
        header[1] === 0x78 &&
        header[2] === 0x69 &&
        header[3] === 0x66 &&
        header[4] === 0 &&
        header[5] === 0
      ) {
        const orientation = readOrientationFromTiff(data, payloadStart + 6, limit);
        if (orientation == null) return { kind: "unknown" };
        if (orientation === 1) return { kind: "upright", orientation: 1 };
        return { kind: "rotated", orientation };
      }
    }
    offset += 2 + segmentLength;
  }
  return { kind: "upright", orientation: 1 };
}

export async function readJpegExifOrientationFromFile(
  file: Blob,
  maxScanBytes = DEFAULT_MAX_SCAN_BYTES,
): Promise<JpegExifOrientationRead> {
  const head = file.slice(0, maxScanBytes);
  const buffer = await head.arrayBuffer();
  return parseJpegExifOrientation(new Uint8Array(buffer), maxScanBytes);
}

export function jpegExifOrientationValue(read: JpegExifOrientationRead): number | null {
  if (read.kind === "not_jpeg") return null;
  if (read.kind === "unknown") return null;
  return read.orientation;
}

/** Original file bytes are safe to upload without re-encoding upright pixels. */
export function isUprightUploadOrientation(mime: string, exifOrientation: number | null): boolean {
  if (mime === "image/jpeg" || mime === "image/jpg") {
    if (exifOrientation == null) return false;
    return exifOrientation === 1;
  }
  return true;
}