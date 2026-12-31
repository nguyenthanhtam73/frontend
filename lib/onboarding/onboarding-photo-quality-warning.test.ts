import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { useOnboardingStore } from "@/lib/stores/onboarding-store";

import { shouldShowMaxPhotosHint } from "./onboarding-max-photos";
import {
  onboardingPhotoQualityWarningAfterPhotosChange,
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

  it("clears warning when the warned photo is removed", () => {
    const next = onboardingPhotoQualityWarningAfterPhotosChange(
      [{ preview: "blob:other" }],
      warning,
    );
    assert.equal(next, null);
    assert.equal(onboardingPhotoQualityWarningVisible([{ preview: "blob:other" }], warning), null);
  });

  it("keeps warning while the warned photo remains", () => {
    const photos = [{ preview: "blob:a" }, { preview: "blob:warned" }];
    assert.deepEqual(
      onboardingPhotoQualityWarningVisible(photos, warning),
      { ...warning, index: 1 },
    );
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