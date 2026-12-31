import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { pickPhotoQualityReason } from "./photo-quality-reason";
import { shouldSkipFacePhotoQualityCheck } from "./photo-quality-context";
import {
  claimPhotoQualityWarningEmit,
  clearPhotoQualityWarningDedupeForTest,
} from "./photo-quality-analytics";
import {
  __setFaceDetectorRuntimeForTest,
  detectFaceOnSample,
} from "./mediapipe-face-detect";
import type { PhotoAnalysisSample } from "./photo-analysis-sample";

const sample: PhotoAnalysisSample = {
  width: 4,
  height: 4,
  data: new Uint8ClampedArray(4 * 4 * 4).fill(200),
};

describe("photo quality A3", () => {
  it("picks reason priority (face before dark before blur)", () => {
    assert.equal(
      pickPhotoQualityReason({ blur: true, tooDark: true, noFace: true }),
      "no_face",
    );
    assert.equal(pickPhotoQualityReason({ backlit: true, blur: true }), "backlit");
    assert.equal(pickPhotoQualityReason({ blur: true }), "blur");
  });

  it("skips face detect on angle / zone slot", () => {
    assert.equal(shouldSkipFacePhotoQualityCheck(0), false);
    assert.equal(shouldSkipFacePhotoQualityCheck(1), true);
  });

  it("dedupes photo_quality_warning per photo key", () => {
    clearPhotoQualityWarningDedupeForTest();
    assert.equal(claimPhotoQualityWarningEmit("k1"), true);
    assert.equal(claimPhotoQualityWarningEmit("k1"), false);
  });

  it("silently skips when face detector times out or errors", async () => {
    __setFaceDetectorRuntimeForTest({
      detect: () => new Promise(() => {
        /* never resolves */
      }),
    });
    const timed = await detectFaceOnSample(sample, 5);
    assert.equal(timed.ok, false);

    __setFaceDetectorRuntimeForTest({
      detect: async () => {
        throw new Error("fail");
      },
    });
    const err = await detectFaceOnSample(sample, 500);
    assert.equal(err.ok, false);
    __setFaceDetectorRuntimeForTest(undefined);
  });
});