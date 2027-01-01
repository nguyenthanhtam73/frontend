import { emptyV3Answers, type V3Answers } from "@/lib/onboarding/v3/types";

export type V3PreviewState = V3Answers;

export function createV3PreviewState(initial?: Partial<V3Answers>): V3PreviewState {
  return { ...emptyV3Answers(), ...initial };
}

export function mergeV3PreviewState(
  state: V3PreviewState,
  patch: Partial<V3Answers>,
): V3PreviewState {
  return { ...state, ...patch };
}