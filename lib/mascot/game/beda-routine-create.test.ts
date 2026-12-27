import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createGameRoutineWithDeps,
  isValidQuickPick,
  profileReadyForRoutineCreate,
  starterAfterOnboardingComplete,
} from "@/lib/mascot/game/beda-routine-create";
import type { SkinProfileResponse } from "@/lib/types/profile";
import type { StarterRoutineDTO } from "@/lib/types/starter-routine";
import type { RoutineDTO } from "@/lib/types/routine";

const SAVED_ROUTINE: RoutineDTO = {
  user_id: "u",
  routine_date: "2026-06-01",
  morning: [{ id: "m1", title: "Rửa mặt", category: "cleanser", completed: false }],
  evening: [{ id: "e1", title: "Tẩy trang", category: "cleanser", completed: false }],
  saved: true,
};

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
    } as unknown as SkinProfileResponse;
    assert.equal(profileReadyForRoutineCreate(profile), true);
  });

  it("detects profile from onboarding snapshot skin_type", () => {
    const profile = {
      id: "p1",
      onboarding_snapshot: { skin_type: "combo" },
    } as unknown as SkinProfileResponse;
    assert.equal(profileReadyForRoutineCreate(profile), true);
    assert.equal(profileReadyForRoutineCreate(null), false);
  });

  it("builds default starter when complete is pending with empty starter payload", () => {
    const starter = starterAfterOnboardingComplete(
      { starterRoutine: { morning: [], evening: [] } as unknown as StarterRoutineDTO },
      { skinType: "oily", concerns: ["acne"] },
      "vi",
    );
    assert.ok((starter.morning?.length ?? 0) + (starter.evening?.length ?? 0) > 0);
  });

  it("persists routine when onboarding complete returns starter_routine_pending", async () => {
    let postRoutineCalls = 0;
    const result = await createGameRoutineWithDeps(
      {
        getAccessToken: () => "token",
        postOnboardingComplete: async () => ({
          profileId: "p1",
          starterRoutine: { morning: [], evening: [] } as unknown as StarterRoutineDTO,
          starterRoutinePending: true,
        }),
        persistRoutineFromStarter: async (starter) => {
          assert.ok((starter.morning?.length ?? 0) + (starter.evening?.length ?? 0) > 0);
          postRoutineCalls += 1;
          return SAVED_ROUTINE;
        },
        apiPost: async () => {
          throw new Error("apiPost should not be called directly");
        },
      },
      {
        locale: "vi",
        profile: null,
        quickPick: { skinType: "oily", concerns: ["acne"] },
      },
    );
    assert.equal(postRoutineCalls, 1);
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.routine.morning.length, 1);
  });

  it("marks profileCommitted when persist fails after onboarding complete", async () => {
    const result = await createGameRoutineWithDeps(
      {
        getAccessToken: () => "token",
        postOnboardingComplete: async () => ({
          profileId: "p1",
          starterRoutine: { morning: ["A"], evening: ["B"] } as unknown as StarterRoutineDTO,
          starterRoutinePending: true,
        }),
        persistRoutineFromStarter: async () => null,
        apiPost: async <T,>() => null as T,
      },
      {
        locale: "vi",
        profile: null,
        quickPick: { skinType: "dry", concerns: ["dryness"] },
      },
    );
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.profileCommitted, true);
      assert.equal(result.code, "api");
    }
  });
});