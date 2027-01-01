import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { V3_ONBOARDING_SCROLL_AREA_CLASS } from "@/lib/onboarding/v3/viewport-layout";

describe("onboarding v3 viewport layout", () => {
  it("exports the scroll-area class used on goal, concerns, and skin screens", () => {
    assert.equal(V3_ONBOARDING_SCROLL_AREA_CLASS, "onboarding-v3-scroll-area");
  });
});