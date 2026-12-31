import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { useOnboardingStore } from "@/lib/stores/onboarding-store";

import { shouldShowMaxPhotosHint } from "./onboarding-max-photos";
import {
  applyOnboardingPhotoQualityInspect,
  onboardingPhotoQualityWarningAfterPhotosChange,
  onboardingPhotoQualityWarningAfterRetakeReplace,
  onboardingPhotoQualityWarningVisible,
  type OnboardingPhotoQualityWarning,
} from "./onboarding-photo-quality-warning";

describe("onboarding photo quality warning", () => {
  const warning: OnboardingPhotoQualityWarning = {
    photoKey: "blob:warned",
    index: 1,
    reason: "too_dark",
    dismissed: false,
  };

  it("keeps warning when another good photo is staged, clears on delete or replace", () => {
    let w: OnboardingPhotoQualityWarning | null = null;
    w = applyOnboardingPhotoQualityInspect(w, "blob:good", 0, null);
    w = applyOnboardingPhotoQualityInspect(w, "blob:bad", 1, {
      primaryReason: "too_dark",
      blurScore: 0,
    });
    assert.equal(w?.photoKey, "blob:bad");
    w = applyOnboardingPhotoQualityInspect(w, "blob:good2", 2, null);
    assert.equal(w?.photoKey, "blob:bad");
    const afterAdd = onboardingPhotoQualityWarningVisible(
      [
        { preview: "blob:good" },
        { preview: "blob:bad" },
        { preview: "blob:good2" },
      ],
      w,
    );
    assert.equal(afterAdd?.photoKey, "blob:bad");

    w = onboardingPhotoQualityWarningAfterPhotosChange(
      [{ preview: "blob:good" }, { preview: "blob:good2" }],
      w,
    );
    assert.equal(w, null);
    assert.equal(
      onboardingPhotoQualityWarningVisible(
        [{ preview: "blob:good" }, { preview: "blob:good2" }],
        afterAdd,
      ),
      null,
    );

    w = applyOnboardingPhotoQualityInspect(null, "blob:bad", 1, {
      primaryReason: "too_dark",
      blurScore: 0,
    });
    w = onboardingPhotoQualityWarningAfterRetakeReplace("blob:bad", w);
    assert.equal(w, null);
  });

  it("clears warning when the warned photo is removed", () => {
    const next = onboardingPhotoQualityWarningAfterPhotosChange(
      [{ preview: "blob:other" }],
      warning,
    );
    assert.equal(next, null);
    assert.equal(onboardingPhotoQualityWarningVisible([{ preview: "blob:other" }], warning), null);
  });

  it("retake at 3/3 does not show max-photos hint for a single replacement file", () => {
    assert.equal(
      shouldShowMaxPhotosHint({
        beforeCount: 3,
        maxPhotos: 3,
        filesSelected: 1,
        replace: false,
        rejectedSet: false,
        replaceSingleAtIndex: 2,
      }),
      false,
    );
  });

  it("replacePhotoAt swaps one staged photo without changing count", () => {
    const store = useOnboardingStore.getState();
    store.reset();
    const item = (id: string) => ({
      file: new File([id], `${id}.jpg`, { type: "image/jpeg" }),
      preview: `blob:${id}`,
    });
    store.addPhoto(item("a"));
    store.addPhoto(item("b"));
    store.addPhoto(item("c"));
    assert.equal(useOnboardingStore.getState().photos.length, 3);
    store.replacePhotoAt(1, item("replacement"));
    const photos = useOnboardingStore.getState().photos;
    assert.equal(photos.length, 3);
    assert.equal(photos[1]!.preview, "blob:replacement");
    store.reset();
  });
});