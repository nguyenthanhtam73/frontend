import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { pickPhotoQualityReason } from "./photo-quality-reason";
import {
  claimPhotoQualityWarningEmit,
  clearPhotoQualityWarningDedupeForTest,
} from "./photo-quality-analytics";

describe("photo quality A3", () => {
  it("picks reason priority: too dark > backlit > blur", () => {
    assert.equal(
      pickPhotoQualityReason({ blur: true, tooDark: true, backlit: true }),
      "too_dark",
    );
    assert.equal(pickPhotoQualityReason({ backlit: true, blur: true }), "backlit");
    assert.equal(pickPhotoQualityReason({ blur: true }), "blur");
  });

  it("dedupes photo_quality_warning per photo key", () => {
    clearPhotoQualityWarningDedupeForTest();
    assert.equal(claimPhotoQualityWarningEmit("k1"), true);
    assert.equal(claimPhotoQualityWarningEmit("k1"), false);
  });
});