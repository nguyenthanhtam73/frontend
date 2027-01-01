import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createV3PreviewState, mergeV3PreviewState } from "@/lib/onboarding/v3/preview-state";

describe("v3 preview state", () => {
  it("keeps earlier answers when merging after back navigation", () => {
    let state = createV3PreviewState({ goal: "glow" });
    state = mergeV3PreviewState(state, { concerns: ["acne"], skinType: "combo" });
    state = mergeV3PreviewState(state, { skinType: null });
    assert.equal(state.goal, "glow");
    assert.deepEqual(state.concerns, ["acne"]);
    assert.equal(state.skinType, null);
  });
});