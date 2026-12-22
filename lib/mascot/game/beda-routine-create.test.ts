import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  isValidQuickPick,
  profileReadyForRoutineCreate,
} from "@/lib/mascot/game/beda-routine-create";
import type { SkinProfileResponse } from "@/lib/types/profile";

describe("beda-routine-create", () => {
  it("requires skin type and at least one concern for quick create", () => {
    assert.equal(isValidQuickPick({ skinType: "oily", concerns: [] }), false);
    assert.equal(
      isValidQuickPick({ skinType: "oily", concerns: ["acne"] }),
      true,
    );
  });

  it("detects profile ready when skin_type is set", () => {
    const profile = {
      id: "p1",
      skin_type: "dry",
    } as SkinProfileResponse;
    assert.equal(profileReadyForRoutineCreate(profile), true);
  });

  it("detects profile from onboarding snapshot skin_type", () => {
    const profile = {
      id: "p1",
      onboarding_snapshot: { skin_type: "combo" },
    } as SkinProfileResponse;
    assert.equal(profileReadyForRoutineCreate(profile), true);
    assert.equal(profileReadyForRoutineCreate(null), false);
  });
});