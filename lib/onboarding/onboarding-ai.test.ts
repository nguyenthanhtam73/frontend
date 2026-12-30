import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  onboardingAiErrorKindFromResponse,
  onboardingAiErrorMessageKey,
} from "@/lib/onboarding/onboarding-ai";

describe("onboarding-ai error mapping", () => {
  it("maps too_few_images to photo_count and the photoCount i18n key", () => {
    const res = new Response(JSON.stringify({ error: { code: "too_few_images" } }), {
      status: 400,
    });
    const json = { error: { code: "too_few_images" } };
    const kind = onboardingAiErrorKindFromResponse(res, json);
    assert.equal(kind, "photo_count");
    assert.equal(onboardingAiErrorMessageKey(kind), "errors.photoCount");
  });

  it("maps too_many_images to the same photoCount message", () => {
    const res = new Response(JSON.stringify({ error: { code: "too_many_images" } }), {
      status: 400,
    });
    const kind = onboardingAiErrorKindFromResponse(res, { error: { code: "too_many_images" } });
    assert.equal(kind, "photo_count");
    assert.equal(onboardingAiErrorMessageKey(kind), "errors.photoCount");
  });

  it("falls back to server kind without a known code", () => {
    const res = new Response("{}", { status: 500 });
    const kind = onboardingAiErrorKindFromResponse(res, {});
    assert.equal(kind, "server");
    assert.equal(onboardingAiErrorMessageKey(kind), "errors.server");
  });
});