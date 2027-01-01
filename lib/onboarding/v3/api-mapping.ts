import type { V3Answers, V3ConcernId, V3GoalId } from "@/lib/onboarding/v3/types";

/** Fields for `POST /api/v1/onboarding/analyze-skin` multipart body. */
export type V3AnalyzeSkinFields = {
  goal?: string;
  concerns?: string;
  skin_type_self?: string;
};

const GOAL_TO_API: Record<V3GoalId, string | null> = {
  glow: "glow",
  clear_acne: "clear_acne",
  barrier: "barrier",
  even_tone: null,
};

const CONCERN_TO_API: Record<V3ConcernId, string | null> = {
  acne: "acne",
  hyperpigmentation: "hyperpigmentation",
  large_pores: "large_pores",
  dryness: "dryness",
  redness: "redness",
  oiliness: null,
};

const SKIN_TYPE_TO_API: Record<NonNullable<V3Answers["skinType"]>, string> = {
  oily: "oily",
  dry: "dry",
  combo: "combo",
  normal: "normal",
  sensitive: "sensitive",
  prefer_not: "prefer_not",
};

/** Map v3 UI answers to API fields; unmapped ids are omitted. */
export function mapV3AnswersToAnalyzeFields(answers: V3Answers): V3AnalyzeSkinFields {
  const out: V3AnalyzeSkinFields = {};

  if (answers.goal) {
    const goal = GOAL_TO_API[answers.goal];
    if (goal) out.goal = goal;
  }

  const concerns = answers.concerns
    .map((id) => CONCERN_TO_API[id])
    .filter((id): id is string => Boolean(id));
  if (concerns.length > 0) {
    out.concerns = concerns.join(",");
  }

  if (answers.skinType) {
    out.skin_type_self = SKIN_TYPE_TO_API[answers.skinType];
  }

  return out;
}