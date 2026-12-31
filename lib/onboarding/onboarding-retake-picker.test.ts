import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  hasPendingOnboardingRetake,
  shouldAppendOnNormalOnboardingPick,
} from "./onboarding-retake-picker";

describe("onboarding retake picker index", () => {
  it("after retake started then cancelled, normal add appends", () => {
    let retakeIndex: number | null = 2;
    assert.equal(hasPendingOnboardingRetake(retakeIndex), true);
    retakeIndex = null;
    assert.equal(shouldAppendOnNormalOnboardingPick(retakeIndex), true);
    assert.equal(hasPendingOnboardingRetake(retakeIndex), false);
  });

  it("while retake is pending, retake input (not normal) may replace", () => {
    assert.equal(hasPendingOnboardingRetake(1), true);
    assert.equal(shouldAppendOnNormalOnboardingPick(1), false);
  });
});