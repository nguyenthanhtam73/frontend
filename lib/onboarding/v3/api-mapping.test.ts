import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { mapV3AnswersToAnalyzeFields } from "@/lib/onboarding/v3/api-mapping";
import { emptyV3Answers } from "@/lib/onboarding/v3/types";

describe("mapV3AnswersToAnalyzeFields", () => {
  it("maps each supported card to the analyze-skin API ids", () => {
    assert.deepEqual(
      mapV3AnswersToAnalyzeFields({
        ...emptyV3Answers(),
        goal: "glow",
        concerns: ["acne", "dryness"],
        skinType: "combo",
      }),
      { goal: "glow", concerns: "acne,dryness", skin_type_self: "combo" },
    );
    assert.deepEqual(
      mapV3AnswersToAnalyzeFields({
        ...emptyV3Answers(),
        goal: "clear_acne",
        concerns: ["hyperpigmentation", "large_pores", "redness"],
        skinType: "sensitive",
      }),
      {
        goal: "clear_acne",
        concerns: "hyperpigmentation,large_pores,redness",
        skin_type_self: "sensitive",
      },
    );
  });

  it("omits even_tone, oiliness, and empty answers", () => {
    assert.deepEqual(
      mapV3AnswersToAnalyzeFields({
        ...emptyV3Answers(),
        goal: "even_tone",
        concerns: ["oiliness", "acne"],
      }),
      { concerns: "acne" },
    );
    assert.deepEqual(mapV3AnswersToAnalyzeFields(emptyV3Answers()), {});
  });

  it("maps not sure to prefer_not", () => {
    assert.deepEqual(
      mapV3AnswersToAnalyzeFields({ ...emptyV3Answers(), skinType: "prefer_not" }),
      { skin_type_self: "prefer_not" },
    );
  });
});