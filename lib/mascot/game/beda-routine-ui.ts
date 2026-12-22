import { sessionOpen, type RoutineSession } from "@/lib/routine/session-window";
import type { RoutineDTO, RoutineStepDTO } from "@/lib/types/routine";

/** Default Sáng / Tối tab from Vietnam session windows (morning 04:00–16:00). */
export function defaultRoutineSession(now: Date = new Date()): RoutineSession {
  return sessionOpen("morning", now) ? "morning" : "evening";
}

export function routineHasSteps(routine: RoutineDTO | null | undefined): boolean {
  if (!routine) return false;
  return (routine.morning?.length ?? 0) + (routine.evening?.length ?? 0) > 0;
}

export function sessionSteps(
  routine: RoutineDTO | null | undefined,
  session: RoutineSession,
): RoutineStepDTO[] {
  if (!routine) return [];
  return session === "morning" ? routine.morning ?? [] : routine.evening ?? [];
}

export function sessionProgress(steps: readonly RoutineStepDTO[]): { done: number; total: number } {
  const total = steps.length;
  const done = steps.filter((step) => step.completed).length;
  return { done, total };
}