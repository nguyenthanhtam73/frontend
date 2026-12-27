import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  defaultRoutineSession,
  routineHasSteps,
  sessionProgress,
} from "@/lib/mascot/game/beda-routine-ui";
import type { RoutineDTO } from "@/lib/types/routine";

describe("beda-routine-ui", () => {
  it("defaults to Sáng during the morning window (Vietnam)", () => {
    const morning = new Date("2026-06-01T02:00:00.000Z"); // 09:00 ICT
    assert.equal(defaultRoutineSession(morning), "morning");
  });

  it("defaults to Tối during the evening window", () => {
    const evening = new Date("2026-06-01T11:00:00.000Z"); // 18:00 ICT
    assert.equal(defaultRoutineSession(evening), "evening");
  });

  it("counts step progress", () => {
    const routine = {
      morning: [
        { id: "a", title: "A", completed: true },
        { id: "b", title: "B", completed: false },
      ],
      evening: [],
    } as unknown as RoutineDTO;
    assert.equal(routineHasSteps(routine), true);
    assert.deepEqual(sessionProgress(routine.morning), { done: 1, total: 2 });
  });
});