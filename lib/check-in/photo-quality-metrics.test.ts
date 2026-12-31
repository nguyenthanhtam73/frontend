import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { classifyPhotoQualityFromMetrics } from "./photo-quality-classifier";
import {
  PHOTO_QUALITY_METRICS_BLUR_FALSE_POSITIVES,
  PHOTO_QUALITY_METRICS_TABLE,
} from "./photo-quality-metrics-fixtures";

describe("photo quality metrics table (portrait calibration)", () => {
  for (const row of PHOTO_QUALITY_METRICS_TABLE) {
    it(`${row.image} → ${row.expected}`, () => {
      const got = classifyPhotoQualityFromMetrics({
        centerMean: row.centerMean,
        centerStd: row.centerStd,
        borderMean: row.borderMean,
        centerP95: row.centerP95,
        blurScore: row.blurScore,
      });
      const want = row.expected === "none" ? null : row.expected;
      if (PHOTO_QUALITY_METRICS_BLUR_FALSE_POSITIVES.has(row.image)) {
        assert.equal(got, "blur", "known blur false positive at threshold 0.05");
        return;
      }
      assert.equal(got, want, `got ${got}, want ${want}`);
    });
  }
});