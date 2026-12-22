import assert from "node:assert/strict";
import { QueryClient } from "@tanstack/react-query";
import { describe, it } from "node:test";

import {
  optimisticRoutineTodayTick,
  readRoutineTodayQuery,
  writeRoutineTodayQuery,
} from "@/lib/routine/routine-today-query-client";
import { routineTodayQueryKey } from "@/lib/routine/today-query";
import type { RoutineDTO } from "@/lib/types/routine";

const base: RoutineDTO = {
  user_id: "u1",
  routine_date: "2026-06-01",
  morning: [{ id: "a", title: "AM", completed: false }],
  evening: [],
  saved: true,
};

describe("routineToday query client cache", () => {
  it("optimistic tick and rollback use routineTodayQueryKey", () => {
    const queryClient = new QueryClient();
    writeRoutineTodayQuery(queryClient, base);
    const next: RoutineDTO = {
      ...base,
      morning: [{ ...base.morning[0], completed: true }],
    };
    const previous = optimisticRoutineTodayTick(queryClient, next);
    assert.deepEqual(readRoutineTodayQuery(queryClient), next);
    assert.deepEqual(previous, base);
    writeRoutineTodayQuery(queryClient, previous);
    assert.deepEqual(queryClient.getQueryData(routineTodayQueryKey), base);
  });
});