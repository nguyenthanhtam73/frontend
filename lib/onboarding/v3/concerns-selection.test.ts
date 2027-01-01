import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { toggleV3Concern } from "@/lib/onboarding/v3/concerns-selection";
import type { V3ConcernId } from "@/lib/onboarding/v3/types";

describe("toggleV3Concern", () => {
  it("adds and removes concerns up to three", () => {
    let list: V3ConcernId[] = [];
    ({ next: list } = toggleV3Concern(list, "acne"));
    assert.deepEqual(list, ["acne"]);
    ({ next: list } = toggleV3Concern(list, "dryness"));
    assert.deepEqual(list, ["acne", "dryness"]);
    ({ next: list } = toggleV3Concern(list, "acne"));
    assert.deepEqual(list, ["dryness"]);
  });

  it("rejects a fourth selection", () => {
    const selected = ["acne", "dryness", "redness"] as const;
    const { next, rejected } = toggleV3Concern(selected, "large_pores");
    assert.equal(rejected, true);
    assert.deepEqual(next, selected);
  });
});