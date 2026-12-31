import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { skinReadbackHasVisibleContent } from "@/components/onboarding/onboarding-skin-readback";

const emptySnapshot = {
  skin_type_guess: "combo",
  undertone_guess: "neutral",
  concerns: [],
  suggested_goal: "glow",
  barrier_signal: "likely_ok",
  confidence: 0.5,
  coaching_notes: "",
  non_diagnostic: "",
  photo_quality: { sufficient: true, tips: [] },
  model_used: "test",
};

describe("skinReadbackHasVisibleContent", () => {
  it("is false for an empty AI shell (no title-only confirm card)", () => {
    assert.equal(skinReadbackHasVisibleContent(emptySnapshot), false);
  });

  it("is true when uncertain copy or chips exist", () => {
    assert.equal(
      skinReadbackHasVisibleContent({ ...emptySnapshot, needs_more_info: true }),
      true,
    );
    assert.equal(
      skinReadbackHasVisibleContent({ ...emptySnapshot, summary: "Da mụn nhẹ." }),
      true,
    );
  });
});