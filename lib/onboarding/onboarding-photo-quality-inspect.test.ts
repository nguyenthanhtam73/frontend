import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { PhotoQualityMeasurement } from "@/lib/check-in/measure-photo-quality";

import {
  forEachOnboardingPhotoQualityInspect,
  onboardingPhotosNeedingQualityInspect,
  resolveOnboardingRetakeIndex,
} from "./onboarding-photo-quality-inspect";
import {
  applyOnboardingPhotoQualityInspect,
  pickOnboardingPhotoQualityNotice,
  type OnboardingPhotoQualityWarnings,
} from "./onboarding-photo-quality-warning";

function blurFinding(): PhotoQualityMeasurement {
  return { primaryReason: "blur", blurScore: 0 };
}

describe("onboarding photo quality inspect scheduling", () => {
  it("replace_set inspects every staged photo (rejected re-pick [blurry, good])", () => {
    const photos = [
      { file: new File([], "blurry.jpg"), preview: "blob:blurry" },
      { file: new File([], "good.jpg"), preview: "blob:good" },
    ];
    const inspected: string[] = [];
    let warnings: OnboardingPhotoQualityWarnings = {};
    forEachOnboardingPhotoQualityInspect(photos, 0, "replace_set", (file, preview) => {
      inspected.push(preview);
      const measurement =
        file.name === "blurry.jpg" ? blurFinding() : null;
      warnings = applyOnboardingPhotoQualityInspect(warnings, preview, measurement);
    });
    assert.deepEqual(inspected, ["blob:blurry", "blob:good"]);
    assert.ok(warnings["blob:blurry"]);
    assert.equal(warnings["blob:good"], undefined);
    assert.equal(
      pickOnboardingPhotoQualityNotice(
        photos.map((p) => ({ preview: p.preview })),
        warnings,
      )?.photoKey,
      "blob:blurry",
    );
  });

  it("append mode inspects only photos added after beforeCount", () => {
    const photos = [
      { file: new File([], "a.jpg"), preview: "blob:a" },
      { file: new File([], "b.jpg"), preview: "blob:b" },
    ];
    const batch = onboardingPhotosNeedingQualityInspect(photos, 1, "append");
    assert.equal(batch.length, 1);
    assert.equal(batch[0]!.preview, "blob:b");
  });

  it("forEachOnboardingPhotoQualityInspect matches batch helper", () => {
    const seen: string[] = [];
    const photos = [
      { file: new File([], "a.jpg"), preview: "blob:a" },
      { file: new File([], "b.jpg"), preview: "blob:b" },
    ];
    forEachOnboardingPhotoQualityInspect(photos, 0, "replace_set", (_f, preview) => {
      seen.push(preview);
    });
    assert.deepEqual(seen, ["blob:a", "blob:b"]);
  });

  it("retake preview resolves after another photo is measured", () => {
    const photos = [
      { preview: "blob:a", file: new File([], "a.jpg") },
      { preview: "blob:b", file: new File([], "b.jpg") },
    ];
    const retakePreviewKey = "blob:a";
    let warnings: OnboardingPhotoQualityWarnings = {};
    warnings = applyOnboardingPhotoQualityInspect(warnings, "blob:b", null);
    assert.equal(resolveOnboardingRetakeIndex(photos, retakePreviewKey), 0);
    warnings = applyOnboardingPhotoQualityInspect(warnings, "blob:a", blurFinding());
    assert.equal(resolveOnboardingRetakeIndex(photos, retakePreviewKey), 0);
    assert.equal(
      pickOnboardingPhotoQualityNotice(
        photos.map((p) => ({ preview: p.preview })),
        warnings,
      )?.photoKey,
      "blob:a",
    );
  });

  it("missing retake preview yields null index", () => {
    assert.equal(resolveOnboardingRetakeIndex([{ preview: "blob:b" }], "blob:a"), null);
    assert.equal(resolveOnboardingRetakeIndex([], null), null);
  });
});