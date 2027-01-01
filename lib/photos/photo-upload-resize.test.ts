import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import {
  CHECKIN_PHOTO_JPEG_QUALITY,
  CHECKIN_PHOTO_MAX_EDGE,
  CHECKIN_PHOTO_SKIP_UNDER_BYTES,
  prepareCheckInPhoto,
} from "@/lib/check-in/prepare-check-in-photo";
import {
  ONBOARDING_PHOTO_JPEG_QUALITY,
  ONBOARDING_PHOTO_MAX_EDGE,
  ONBOARDING_PHOTO_SKIP_UNDER_BYTES,
  compressOnboardingPhoto,
} from "@/lib/onboarding/compress-photo";
import { createPhotoCompressDomHarness } from "@/lib/photos/photo-compress-test-harness";
import {
  fileFromJpegFixture,
  fileFromJpegWithoutExif,
  minimalJpegWithExifOrientation,
  minimalJpegWithoutExif,
} from "@/lib/photos/jpeg-exif-fixtures";
import type { StoredImageDims } from "@/lib/photos/photo-compress-test-harness";

const EXIF_JPEG_BASE_BYTES = minimalJpegWithExifOrientation(1).length;
const NO_EXIF_JPEG_BASE_BYTES = minimalJpegWithoutExif().length;

function padBytesForTotalSize(baseBytes: number, totalBytes: number): number {
  return Math.max(0, totalBytes - baseBytes);
}

function uprightJpeg(
  name: string,
  stored: StoredImageDims,
  totalBytes: number,
  orientation = 1,
): File {
  return fileFromJpegFixture(
    name,
    orientation,
    padBytesForTotalSize(EXIF_JPEG_BASE_BYTES, totalBytes),
  );
}

function jpegWithoutExif(name: string, stored: StoredImageDims, totalBytes: number): File {
  return fileFromJpegWithoutExif(
    name,
    padBytesForTotalSize(NO_EXIF_JPEG_BASE_BYTES, totalBytes),
  );
}

const storedDimsByFile = new WeakMap<File, StoredImageDims>();

function bindDims(file: File, dims: StoredImageDims): File {
  storedDimsByFile.set(file, dims);
  return file;
}

function dimsForFile(file: File): StoredImageDims {
  return storedDimsByFile.get(file) ?? { width: 120, height: 80 };
}

describe("photo upload resize policy (check-in + onboarding)", () => {
  const harness = createPhotoCompressDomHarness();

  afterEach(() => {
    harness.restore();
  });

  it("re-encodes a large upright JPEG once for check-in (1600px, 0.85) and onboarding (1280px, 0.88)", async () => {
    const stored = { width: 4000, height: 3000 };
    const fiveMb = 5 * 1024 * 1024;
    const file = bindDims(uprightJpeg("big-upright.jpg", stored, fiveMb), stored);

    harness.install(dimsForFile);

    const checkIn = await prepareCheckInPhoto(file);
    assert.equal("file" in checkIn, true);
    if (!("file" in checkIn)) return;
    assert.notEqual(checkIn.file, file);
    assert.equal(harness.encodeCalls, 1);
    assert.deepEqual(harness.encodes[0], {
      canvasWidth: 1600,
      canvasHeight: 1200,
      quality: CHECKIN_PHOTO_JPEG_QUALITY,
    });

    harness.reset();
    harness.install(dimsForFile);

    const onboarding = await compressOnboardingPhoto(file, { includePreview: false });
    assert.notEqual(onboarding.file, file);
    assert.equal(harness.encodeCalls, 1);
    assert.deepEqual(harness.encodes[0], {
      canvasWidth: 1280,
      canvasHeight: 960,
      quality: ONBOARDING_PHOTO_JPEG_QUALITY,
    });
  });

  it("re-encodes a large JPEG without Exif the same as a large upright JPEG", async () => {
    const stored = { width: 4000, height: 3000 };
    const fiveMb = 5 * 1024 * 1024;
    const file = bindDims(jpegWithoutExif("big-no-exif.jpg", stored, fiveMb), stored);

    harness.install(dimsForFile);

    const checkIn = await prepareCheckInPhoto(file);
    assert.equal("file" in checkIn, true);
    if (!("file" in checkIn)) return;
    assert.notEqual(checkIn.file, file);
    assert.equal(harness.encodeCalls, 1);
    assert.deepEqual(harness.encodes[0], {
      canvasWidth: 1600,
      canvasHeight: 1200,
      quality: CHECKIN_PHOTO_JPEG_QUALITY,
    });

    harness.reset();
    harness.install(dimsForFile);

    const onboarding = await compressOnboardingPhoto(file, { includePreview: false });
    assert.notEqual(onboarding.file, file);
    assert.equal(harness.encodeCalls, 1);
    assert.deepEqual(harness.encodes[0], {
      canvasWidth: 1280,
      canvasHeight: 960,
      quality: ONBOARDING_PHOTO_JPEG_QUALITY,
    });
  });

  it("uploads a small upright JPEG unchanged without encoding", async () => {
    const stored = { width: 1200, height: 900 };
    const threeHundredKb = 300 * 1024;
    const file = bindDims(uprightJpeg("small-upright.jpg", stored, threeHundredKb), stored);

    harness.install(dimsForFile);

    const checkIn = await prepareCheckInPhoto(file);
    assert.equal("file" in checkIn, true);
    if (!("file" in checkIn)) return;
    assert.equal(checkIn.file, file);
    assert.equal(harness.encodeCalls, 0);

    harness.reset();
    harness.install(dimsForFile);

    const onboarding = await compressOnboardingPhoto(file, { includePreview: false });
    assert.equal(onboarding.file, file);
    assert.equal(harness.encodeCalls, 0);
  });

  it("re-encodes a small JPEG with orientation 6 to upright 900×1200", async () => {
    const stored = { width: 1200, height: 900 };
    const threeHundredKb = 300 * 1024;
    const file = bindDims(uprightJpeg("small-portrait-exif.jpg", stored, threeHundredKb, 6), stored);

    harness.install(dimsForFile);

    const checkIn = await prepareCheckInPhoto(file);
    assert.equal("file" in checkIn, true);
    if (!("file" in checkIn)) return;
    assert.notEqual(checkIn.file, file);
    assert.equal(harness.encodeCalls, 1);
    assert.deepEqual(harness.encodes[0], {
      canvasWidth: 900,
      canvasHeight: 1200,
      quality: CHECKIN_PHOTO_JPEG_QUALITY,
    });
  });

  it("re-encodes when upright but over the skip byte threshold within the edge cap", async () => {
    const stored = { width: 1500, height: 1100 };
    const checkInBytes = 900 * 1024;
    const onboardingBytes = 600 * 1024;
    const checkInFile = bindDims(uprightJpeg("fat-checkin.jpg", stored, checkInBytes), stored);
    const onboardingFile = bindDims(uprightJpeg("fat-onboarding.jpg", stored, onboardingBytes), stored);

    assert.ok(checkInBytes > CHECKIN_PHOTO_SKIP_UNDER_BYTES);
    assert.ok(onboardingBytes > ONBOARDING_PHOTO_SKIP_UNDER_BYTES);
    assert.ok(Math.max(stored.width, stored.height) <= CHECKIN_PHOTO_MAX_EDGE);
    assert.ok(Math.max(stored.width, stored.height) > ONBOARDING_PHOTO_MAX_EDGE);

    harness.install(dimsForFile);
    const checkIn = await prepareCheckInPhoto(checkInFile);
    assert.equal("file" in checkIn, true);
    assert.equal(harness.encodeCalls, 1);
    assert.deepEqual(harness.encodes[0], {
      canvasWidth: 1500,
      canvasHeight: 1100,
      quality: CHECKIN_PHOTO_JPEG_QUALITY,
    });

    harness.reset();
    harness.install(dimsForFile);

    const onboarding = await compressOnboardingPhoto(onboardingFile, { includePreview: false });
    assert.notEqual(onboarding.file, onboardingFile);
    assert.equal(harness.encodeCalls, 1);
    assert.deepEqual(harness.encodes[0], {
      canvasWidth: 1280,
      canvasHeight: 939,
      quality: ONBOARDING_PHOTO_JPEG_QUALITY,
    });
  });
});