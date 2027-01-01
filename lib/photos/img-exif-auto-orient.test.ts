import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import {
  jpegExifOrientationValue,
  parseJpegExifOrientation,
} from "@/lib/photos/jpeg-exif-orientation";

import {
  IMG_EXIF_PROBE_AUTO_ORIENTED_HEIGHT,
  IMG_EXIF_PROBE_AUTO_ORIENTED_WIDTH,
  IMG_EXIF_PROBE_JPEG_BASE64,
  IMG_EXIF_PROBE_STORED_HEIGHT,
  IMG_EXIF_PROBE_STORED_WIDTH,
  imgElementAutoAppliesExif,
  imgReportsAutoOrientedDimensions,
  resetImgExifAutoOrientProbeCache,
} from "./img-exif-auto-orient";

function readJpegUint16(data: Uint8Array, offset: number): number {
  return (data[offset]! << 8) | data[offset + 1]!;
}

/** Stored pixel size from the first SOF0/SOF2 segment (before EXIF display transform). */
function jpegStoredPixelDimensions(data: Uint8Array): { width: number; height: number } | null {
  if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 4 <= data.length) {
    if (data[offset] !== 0xff) return null;
    const marker = data[offset + 1]!;
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const segmentLength = readJpegUint16(data, offset + 2);
    if (segmentLength < 2 || offset + 2 + segmentLength > data.length) return null;
    if (marker === 0xc0 || marker === 0xc2) {
      if (offset + 9 > data.length) return null;
      const height = readJpegUint16(data, offset + 5);
      const width = readJpegUint16(data, offset + 7);
      return { width, height };
    }
    offset += 2 + segmentLength;
  }
  return null;
}

describe("imgElementAutoAppliesExif", () => {
  afterEach(() => {
    resetImgExifAutoOrientProbeCache();
  });

  it("embeds a 4×2 JPEG with EXIF orientation 6 matching exported constants", () => {
    const bytes = Buffer.from(IMG_EXIF_PROBE_JPEG_BASE64, "base64");
    const stored = jpegStoredPixelDimensions(bytes);
    assert.deepEqual(stored, {
      width: IMG_EXIF_PROBE_STORED_WIDTH,
      height: IMG_EXIF_PROBE_STORED_HEIGHT,
    });
    assert.equal(jpegExifOrientationValue(parseJpegExifOrientation(bytes)), 6);
    assert.equal(IMG_EXIF_PROBE_AUTO_ORIENTED_WIDTH, IMG_EXIF_PROBE_STORED_HEIGHT);
    assert.equal(IMG_EXIF_PROBE_AUTO_ORIENTED_HEIGHT, IMG_EXIF_PROBE_STORED_WIDTH);
  });

  it("detects browsers that already upright the probe image", async () => {
    const applies = await imgElementAutoAppliesExif(async () => ({
      naturalWidth: IMG_EXIF_PROBE_AUTO_ORIENTED_WIDTH,
      naturalHeight: IMG_EXIF_PROBE_AUTO_ORIENTED_HEIGHT,
    }));
    assert.equal(applies, true);
  });

  it("detects browsers that leave the probe at stored dimensions", async () => {
    const applies = await imgElementAutoAppliesExif(async () => ({
      naturalWidth: IMG_EXIF_PROBE_STORED_WIDTH,
      naturalHeight: IMG_EXIF_PROBE_STORED_HEIGHT,
    }));
    assert.equal(applies, false);
  });

  it("memoizes the probe result for the session", async () => {
    let calls = 0;
    const probe = async () => {
      calls += 1;
      return { naturalWidth: IMG_EXIF_PROBE_AUTO_ORIENTED_WIDTH, naturalHeight: IMG_EXIF_PROBE_AUTO_ORIENTED_HEIGHT };
    };
    assert.equal(await imgElementAutoAppliesExif(probe), true);
    assert.equal(await imgElementAutoAppliesExif(probe), true);
    assert.equal(calls, 1);
  });

  it("falls back to manual transforms when the probe cannot load", async () => {
    assert.equal(await imgElementAutoAppliesExif(async () => null), false);
    assert.equal(imgReportsAutoOrientedDimensions({ naturalWidth: 4, naturalHeight: 2 }), false);
    assert.equal(imgReportsAutoOrientedDimensions({ naturalWidth: 2, naturalHeight: 4 }), true);
  });
});