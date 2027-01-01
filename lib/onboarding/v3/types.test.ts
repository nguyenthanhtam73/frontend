import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { V3_GOAL_IDS } from "@/lib/onboarding/v3/types";

describe("V3_GOAL_IDS order", () => {
  it("matches the approved 2×2 grid (Sáng khoẻ / Giảm mụn, Đều màu / Dịu da)", () => {
    assert.deepEqual(V3_GOAL_IDS, ["glow", "clear_acne", "even_tone", "barrier"]);
  });
});