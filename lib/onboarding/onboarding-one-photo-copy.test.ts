import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

type OnboardingMessages = {
  onboarding: {
    step1: { photosOptionalHint: string };
    photoGuide: { goodAngle: string; footer: string };
    photos: { hint: string; needOne: string };
    aiLoading: {
      earlyContextPhotos: string;
      errors: { photoCount: string };
    };
  };
};

function readOnboarding(locale: "vi" | "en"): OnboardingMessages["onboarding"] {
  const json = JSON.parse(
    fs.readFileSync(path.join(ROOT, "messages", `${locale}.json`), "utf8"),
  ) as OnboardingMessages;
  return json.onboarding;
}

describe("onboarding one-photo copy", () => {
  it("VI step1 hint and photoCount error describe one front photo / 1–3 range", () => {
    const vi = readOnboarding("vi");
    assert.equal(
      vi.step1.photosOptionalHint,
      "1 ảnh chính diện, đủ sáng là đủ — không bắt buộc.",
    );
    assert.match(vi.aiLoading.errors.photoCount, /1–3/);
    assert.doesNotMatch(vi.photoGuide.goodAngle, /nghiêng/i);
    assert.doesNotMatch(vi.photos.hint, /2–3/);
  });

  it("EN step1 hint, photoCount, and earlyContextPhotos use one-photo / plural ICU", () => {
    const en = readOnboarding("en");
    assert.equal(en.step1.photosOptionalHint, "One clear front photo is enough — optional.");
    assert.match(en.aiLoading.errors.photoCount, /1 to 3/);
    assert.match(en.aiLoading.earlyContextPhotos, /\{count, plural/);
    assert.doesNotMatch(en.photoGuide.goodAngle, /¾|profile/i);
    assert.doesNotMatch(en.photos.hint, /2–3|2 to 3/i);
  });
});