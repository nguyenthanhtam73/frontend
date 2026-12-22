import type { QueryClient } from "@tanstack/react-query";

import type { RoutineDTO } from "@/lib/types/routine";

import { routineTodayQueryKey } from "@/lib/routine/today-query";

export function readRoutineTodayQuery(queryClient: QueryClient): RoutineDTO | undefined {
  return queryClient.getQueryData<RoutineDTO>(routineTodayQueryKey);
}

export function writeRoutineTodayQuery(queryClient: QueryClient, value: RoutineDTO | undefined): void {
  queryClient.setQueryData(routineTodayQueryKey, value);
}

/** Optimistic routine tick — always uses the shared `routineTodayQueryKey`. */
export function optimisticRoutineTodayTick(
  queryClient: QueryClient,
  next: RoutineDTO,
): RoutineDTO | undefined {
  const previous = readRoutineTodayQuery(queryClient);
  writeRoutineTodayQuery(queryClient, next);
  return previous;
}