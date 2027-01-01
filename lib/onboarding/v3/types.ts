export const V3_GOAL_IDS = ["glow", "clear_acne", "even_tone", "barrier"] as const;
export type V3GoalId = (typeof V3_GOAL_IDS)[number];

export const V3_CONCERN_IDS = [
  "acne",
  "hyperpigmentation",
  "large_pores",
  "dryness",
  "redness",
  "oiliness",
] as const;
export type V3ConcernId = (typeof V3_CONCERN_IDS)[number];

export const V3_SKIN_TYPE_IDS = [
  "oily",
  "dry",
  "combo",
  "normal",
  "sensitive",
  "prefer_not",
] as const;
export type V3SkinTypeId = (typeof V3_SKIN_TYPE_IDS)[number];

export const V3_MAX_CONCERNS = 3;

export type V3Answers = {
  goal: V3GoalId | null;
  concerns: V3ConcernId[];
  skinType: V3SkinTypeId | null;
};

export function emptyV3Answers(): V3Answers {
  return { goal: null, concerns: [], skinType: null };
}