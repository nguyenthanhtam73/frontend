import { V3_MAX_CONCERNS, type V3ConcernId } from "@/lib/onboarding/v3/types";

/** Toggle a concern; returns unchanged when already at max and adding a new one. */
export function toggleV3Concern(
  selected: readonly V3ConcernId[],
  id: V3ConcernId,
): { next: V3ConcernId[]; rejected: boolean } {
  if (selected.includes(id)) {
    return { next: selected.filter((item) => item !== id), rejected: false };
  }
  if (selected.length >= V3_MAX_CONCERNS) {
    return { next: [...selected], rejected: true };
  }
  return { next: [...selected, id], rejected: false };
}