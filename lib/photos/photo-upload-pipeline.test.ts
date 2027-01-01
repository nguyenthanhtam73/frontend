import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import { fileFromJpegFixture } from "@/lib/photos/jpeg-exif-fixtures";
import { resetImgExifAutoOrientProbeCache } from "@/lib/photos/img-exif-auto-orient";
import { prepareCheckInPhoto, resolveCheckInPreparedFile } from "@/lib/check-in/prepare-check-in-photo";
import {
  compressPhotoFile,
  fileAfterCompressionFallback,
  shouldSkipReencodeForFile,
} from "@/lib/onboarding/compress-photo";
import { prepareBottlePhoto } from "@/lib/tools/compatibility/bottle-photo";

type ImgLike = {
  naturalWidth: number;
  naturalHeight: number;
  onload: (() => void) | null;
  onerror: (() => void) | null;
  src: string;
  style: { imageOrientation?: string };
};

describe("photo upload pipeline (single encode + orientation)", () => {
  let encodeCalls = 0;
  const originalDocument = globalThis.document;
  const originalCreateImageBitmap = globalThis.createImageBitmap;
  const originalImage = globalThis.Image;
  const originalUrl = globalThis.URL;

  afterEach(() => {
    encodeCalls = 0;
    resetImgExifAutoOrientProbeCache();
    globalThis.document = originalDocument;
    globalThis.createImageBitmap = originalCreateImageBitmap;
    globalThis.Image = originalImage;
    globalThis.URL = originalUrl;
  });

  function installDomHarness(storedWidth = 120, storedHeight = 80) {
    class FakeImage {
      naturalWidth = storedWidth;
      naturalHeight = storedHeight;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      src = "";
      style: ImgLike["style"] = {};
      constructor() {
        queueMicrotask(() => this.onload?.());
      }
    }

    const ctx = {
      fillStyle: "",
      fillRect() {},
      drawImage() {},
      save() {},
      restore() {},
      rotate() {},
      translate() {},
      scale() {},
      transform() {},
    };
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ctx,
      toBlob(
        callback: (blob: Blob | null) => void,
        _type: string,
        _quality: number,
      ) {
        encodeCalls += 1;
        callback(new Blob([new Uint8Array(128)], { type: "image/jpeg" }));
      },
    };

    globalThis.document = {
      createElement(tag: string) {
        if (tag === "canvas") return canvas as unknown as HTMLCanvasElement;
        throw new Error(`unexpected ${tag}`);
      },
    } as unknown as Document;

    globalThis.createImageBitmap = async () => {
      throw new Error("bitmap unsupported");
    };

    globalThis.Image = FakeImage as unknown as typeof Image;

    globalThis.URL = {
      createObjectURL: () => "blob:fake",
      revokeObjectURL: () => undefined,
    } as unknown as typeof URL;
  }

  it("skips re-encode only for small upright JPEGs", () => {
    assert.equal(
      shouldSkipReencodeForFile({
        mime: "image/jpeg",
        byteSize: 100_000,
        longEdge: 1280,
        maxEdge: 1280,
        skipUnderBytes: 500_000,
        skipOnlyJpeg: true,
        allowSkip: true,
        exifOrientation: 1,
      }),
      true,
    );
    assert.equal(
      shouldSkipReencodeForFile({
        mime: "image/jpeg",
        byteSize: 100_000,
        longEdge: 1280,
        maxEdge: 1280,
        skipUnderBytes: 500_000,
        skipOnlyJpeg: true,
        allowSkip: true,
        exifOrientation: 6,
      }),
      false,
    );
  });

  it("encodes once for a transposed portrait JPEG and never falls back to original bytes", async () => {
    installDomHarness();
    const original = fileFromJpegFixture("rear-portrait.jpg", 6, 40_000);
    const encoded = await compressPhotoFile(original, {
      allowSkip: true,
      orientFromExif: true,
    });
    assert.equal(encodeCalls, 1);
    assert.notEqual(encoded, original);
    const chosen = fileAfterCompressionFallback(original, encoded, true, 6);
    assert.equal(chosen, encoded);
  });

  it("does not upload original bytes when check-in compression fails on a rotated JPEG", () => {
    const original = fileFromJpegFixture("rotated.jpg", 3);
    assert.deepEqual(
      resolveCheckInPreparedFile({
        original,
        prepared: null,
        heic: false,
        originalExifOrientation: 3,
      }),
      { error: "decode_failed" },
    );
  });

  it("keeps a smaller encode for check-in even when it is larger than the original but upright", () => {
    const original = fileFromJpegFixture("upright.jpg", 1, 2_000);
    const prepared = new File([new Uint8Array(original.size + 100)], "face.jpg", {
      type: "image/jpeg",
    });
    assert.deepEqual(
      resolveCheckInPreparedFile({
        original,
        prepared,
        heic: false,
        originalExifOrientation: 1,
      }),
      { file: original },
    );
    assert.deepEqual(
      resolveCheckInPreparedFile({
        original,
        prepared,
        heic: false,
        originalExifOrientation: 8,
      }),
      { file: prepared },
    );
  });

  it("calls the encoder exactly once for bottle photos", async () => {
    installDomHarness();
    let compressCalls = 0;
    const compress = async (file: File) => {
      compressCalls += 1;
      return compressPhotoFile(file, {
        allowSkip: false,
        orientFromExif: true,
        maxEdge: 1280,
        quality: 0.8,
      });
    };
    const file = fileFromJpegFixture("label.jpg", 1);
    const result = await prepareBottlePhoto(file, compress);
    assert.equal("file" in result, true);
    assert.equal(compressCalls, 1);
    assert.equal(encodeCalls, 1);
  });

  it("runs a single prepareCheckInPhoto encode path for HEIC and upright JPEG", async () => {
    installDomHarness();
    const jpeg = fileFromJpegFixture("face.jpg", 1, 1);
    const jpegResult = await prepareCheckInPhoto(jpeg);
    assert.equal("file" in jpegResult, true);
    assert.equal(encodeCalls, 0);

    const heic = new File([new Uint8Array(64)], "shot.heic", { type: "image/heic" });
    const heicResult = await prepareCheckInPhoto(heic);
    assert.equal(heicResult && "file" in heicResult, true);
    if (!heicResult || !("file" in heicResult)) return;
    assert.equal(heicResult.file.type, "image/jpeg");
    assert.equal(encodeCalls, 1);
  });
});