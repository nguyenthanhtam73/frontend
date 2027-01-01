import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { minimalJpegWithExifOrientation } from "@/lib/photos/jpeg-exif-fixtures";

import {
  isUprightUploadOrientation,
  jpegExifOrientationValue,
  parseJpegExifOrientation,
} from "./jpeg-exif-orientation";

describe("parseJpegExifOrientation", () => {
  it("reads orientations 1 through 8 from a hand-built APP1 segment", () => {
    for (let orientation = 1; orientation <= 8; orientation++) {
      const read = parseJpegExifOrientation(minimalJpegWithExifOrientation(orientation));
      assert.equal(jpegExifOrientationValue(read), orientation);
    }
  });

  it("treats a JPEG without an Exif segment as upright", () => {
    const bare = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    const read = parseJpegExifOrientation(bare);
    assert.equal(read.kind, "upright");
    assert.equal(jpegExifOrientationValue(read), 1);
  });

  it("returns not_jpeg for other formats", () => {
    const read = parseJpegExifOrientation(new Uint8Array([0x89, 0x50, 0x4e, 0x47]));
    assert.equal(read.kind, "not_jpeg");
    assert.equal(jpegExifOrientationValue(read), null);
  });

  it("returns unknown for a truncated JPEG header", () => {
    const truncated = minimalJpegWithExifOrientation(6).subarray(0, 12);
    const read = parseJpegExifOrientation(truncated);
    assert.equal(read.kind, "unknown");
    assert.equal(jpegExifOrientationValue(read), null);
  });
});

describe("isUprightUploadOrientation", () => {
  it("allows only orientation 1 for JPEG uploads", () => {
    assert.equal(isUprightUploadOrientation("image/jpeg", 1), true);
    assert.equal(isUprightUploadOrientation("image/jpeg", null), false);
    for (const value of [2, 3, 4, 5, 6, 7, 8]) {
      assert.equal(isUprightUploadOrientation("image/jpeg", value), false);
    }
    assert.equal(isUprightUploadOrientation("image/png", null), true);
  });
});