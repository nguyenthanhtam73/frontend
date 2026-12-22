import { inferCategory } from "@/components/check-in/routine-hint-parser";
import { localId, stripStep } from "@/components/routine/routine-helpers";
import {
  ROUTINE_MAX_STEPS_PER_SESSION,
  ROUTINE_MIN_STEPS_TOTAL,
} from "@/lib/routine/step-limits";
import type { RoutineSession } from "@/lib/routine/session-window";
import type { RoutineDTO, RoutineStepDTO } from "@/lib/types/routine";

export type BedaEditStep = RoutineStepDTO & {
  /** Stable key for completion mapping across rename/reorder within this edit session. */
  editKey: string;
};

const MORNING_QUICK_PICKS = [
  "Sữa rửa mặt",
  "Toner",
  "Serum",
  "Kem dưỡng ẩm",
  "Kem chống nắng",
] as const;

const EVENING_QUICK_PICKS = [
  "Tẩy trang",
  "Sữa rửa mặt",
  "Toner",
  "Serum",
  "Kem dưỡng ẩm",
] as const;

export function bedaQuickPickLabels(session: RoutineSession): readonly string[] {
  return session === "morning" ? MORNING_QUICK_PICKS : EVENING_QUICK_PICKS;
}

export function cloneStepsForEdit(steps: readonly RoutineStepDTO[]): BedaEditStep[] {
  return steps.map((step) => ({
    ...step,
    editKey: step.id,
    title: step.title ?? "",
  }));
}

export function trimStepTitle(title: string): string {
  return title.trim();
}

export function isNonEmptyStepTitle(title: string): boolean {
  return trimStepTitle(title).length > 0;
}

export function canAddEditStep(
  sessionSteps: readonly BedaEditStep[],
  maxPerSession = ROUTINE_MAX_STEPS_PER_SESSION,
): boolean {
  return sessionSteps.length < maxPerSession;
}

export function canDeleteEditStep(
  sessionSteps: readonly BedaEditStep[],
  otherSessionSteps: readonly RoutineStepDTO[],
): boolean {
  if (sessionSteps.length === 0) return false;
  if (sessionSteps.length > 1) return true;
  return otherSessionSteps.length >= ROUTINE_MIN_STEPS_TOTAL;
}

export function canMoveEditStep(index: number, total: number, delta: -1 | 1): boolean {
  const target = index + delta;
  return target >= 0 && target < total;
}

export function addEditStepFromTitle(
  steps: readonly BedaEditStep[],
  title: string,
): { ok: true; steps: BedaEditStep[] } | { ok: false; reason: "empty" | "max" } {
  const trimmed = trimStepTitle(title);
  if (!trimmed) return { ok: false, reason: "empty" };
  if (!canAddEditStep(steps)) return { ok: false, reason: "max" };
  const id = localId();
  const next: BedaEditStep = {
    id,
    editKey: id,
    title: trimmed,
    category: inferCategory(trimmed),
    notes: "",
    completed: false,
  };
  return { ok: true, steps: [...steps, next] };
}

export function renameEditStep(
  steps: readonly BedaEditStep[],
  editKey: string,
  title: string,
): BedaEditStep[] {
  return steps.map((step) =>
    step.editKey === editKey ? { ...step, title } : step,
  );
}

export function deleteEditStep(
  steps: readonly BedaEditStep[],
  editKey: string,
  otherSessionSteps: readonly RoutineStepDTO[],
): { ok: true; steps: BedaEditStep[] } | { ok: false; reason: "min" } {
  const target = steps.find((s) => s.editKey === editKey);
  if (!target) return { ok: true, steps: [...steps] };
  const next = steps.filter((s) => s.editKey !== editKey);
  if (!canDeleteEditStep(steps, otherSessionSteps)) return { ok: false, reason: "min" };
  return { ok: true, steps: next };
}

export function moveEditStep(
  steps: readonly BedaEditStep[],
  editKey: string,
  delta: -1 | 1,
): BedaEditStep[] {
  const idx = steps.findIndex((s) => s.editKey === editKey);
  if (idx < 0 || !canMoveEditStep(idx, steps.length, delta)) return [...steps];
  const copy = [...steps];
  const [moved] = copy.splice(idx, 1);
  copy.splice(idx + delta, 0, moved);
  return copy;
}

export type BedaEditValidation = {
  canSave: boolean;
  hasEmptyTitles: boolean;
  belowMinTotal: boolean;
};

export function validateBedaEditDraft(
  sessionSteps: readonly BedaEditStep[],
  otherSessionSteps: readonly RoutineStepDTO[],
): BedaEditValidation {
  const named = sessionSteps.filter((s) => isNonEmptyStepTitle(s.title));
  const otherNamed = otherSessionSteps.filter((s) => isNonEmptyStepTitle(s.title ?? ""));
  const hasEmptyTitles = sessionSteps.some((s) => !isNonEmptyStepTitle(s.title));
  const totalNamed = named.length + otherNamed.length;
  const belowMinTotal = totalNamed < ROUTINE_MIN_STEPS_TOTAL;
  const rowTitlesValid =
    sessionSteps.length === 0 || sessionSteps.every((s) => isNonEmptyStepTitle(s.title));
  const canSave = rowTitlesValid && !belowMinTotal;
  return {
    canSave,
    hasEmptyTitles,
    belowMinTotal,
  };
}

/** POST /api/v1/routines body for in-game manual_edit — other session untouched; completion by step id. */
export function buildBedaManualEditPayload(
  prior: RoutineDTO,
  session: RoutineSession,
  editedSessionSteps: readonly BedaEditStep[],
): {
  morning: ReturnType<typeof stripStep>[];
  evening: ReturnType<typeof stripStep>[];
  notes: string;
  source: string;
  skill_mode: string;
  save_kind: "manual_edit";
  routine_date?: string;
} {
  const completionById = new Map<string, boolean>();
  const allPrior = [...(prior.morning ?? []), ...(prior.evening ?? [])];
  for (const step of allPrior) {
    completionById.set(step.id, !!step.completed);
  }

  const toDto = (step: BedaEditStep): RoutineStepDTO => ({
    ...step,
    title: trimStepTitle(step.title),
    completed: completionById.get(step.id) ?? step.completed ?? false,
  });

  const named = editedSessionSteps
    .filter((s) => isNonEmptyStepTitle(s.title))
    .map(toDto);

  const morning =
    session === "morning" ? named.map(stripStep) : (prior.morning ?? []).map(stripStep);
  const evening =
    session === "evening" ? named.map(stripStep) : (prior.evening ?? []).map(stripStep);

  return {
    morning,
    evening,
    notes: prior.notes ?? "",
    source: prior.source === "ai_suggested" ? "ai_suggested" : "manual",
    skill_mode: prior.skill_mode ?? "",
    save_kind: "manual_edit",
    ...(prior.routine_date ? { routine_date: prior.routine_date } : {}),
  };
}