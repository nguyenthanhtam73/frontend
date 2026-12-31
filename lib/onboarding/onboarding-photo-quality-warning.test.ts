import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  claimPhotoQualityWarningEmit,
  clearPhotoQualityWarningDedupeForTest,
} from "@/lib/check-in/photo-quality-analytics";
import { useOnboardingStore } from "@/lib/stores/onboarding-store";

import { shouldShowMaxPhotosHint } from "./onboarding-max-photos";
import {
  applyOnboardingPhotoQualityInspect,
  dismissOnboardingPhotoQualityWarning,
  pickOnboardingPhotoQualityNotice,
  pruneOnboardingPhotoQualityWarnings,
  removeOnboardingPhotoQualityWarning,
  type OnboardingPhotoQualityWarnings,
} from "./onboarding-photo-quality-warning";

function bad(reason: "too_dark" | "blur" = "too_dark") {
  return { primaryReason: reason, blurScore: 0 };
}

describe("onboarding photo quality warnings (per photo)", () => {
  const photos = (keys: string[]) => keys.map((preview) => ({ preview }));

  it("A+B both bad: delete B and A's warning shows", () => {
    let w: OnboardingPhotoQualityWarnings = {};
    w = applyOnboardingPhotoQualityInspect(w, "blob:A", bad());
    w = applyOnboardingPhotoQualityInspect(w, "blob:B", bad("blur"));
    assert.equal(pickOnboardingPhotoQualityNotice(photos(["blob:A", "blob:B"]), w)?.photoKey, "blob:A");
    w = removeOnboardingPhotoQualityWarning(w, "blob:B");
    w = pruneOnboardingPhotoQualityWarnings(w, photos(["blob:A"]));
    const notice = pickOnboardingPhotoQualityNotice(photos(["blob:A"]), w);
    assert.equal(notice?.photoKey, "blob:A");
    assert.equal(notice?.reason, "too_dark");
  });

  it("A+B: retake B with a good photo and A's warning shows", () => {
    let w: OnboardingPhotoQualityWarnings = {};
    w = applyOnboardingPhotoQualityInspect(w, "blob:A", bad());
    w = applyOnboardingPhotoQualityInspect(w, "blob:B", bad("blur"));
    w = removeOnboardingPhotoQualityWarning(w, "blob:B");
    w = applyOnboardingPhotoQualityInspect(w, "blob:B-good", null);
    w = pruneOnboardingPhotoQualityWarnings(w, photos(["blob:A", "blob:B-good"]));
    assert.equal(pickOnboardingPhotoQualityNotice(photos(["blob:A", "blob:B-good"]), w)?.photoKey, "blob:A");
  });

  it("A+B: dismiss A and B's warning shows", () => {
    let w: OnboardingPhotoQualityWarnings = {};
    w = applyOnboardingPhotoQualityInspect(w, "blob:A", bad());
    w = applyOnboardingPhotoQualityInspect(w, "blob:B", bad("blur"));
    w = dismissOnboardingPhotoQualityWarning(w, "blob:A");
    const notice = pickOnboardingPhotoQualityNotice(photos(["blob:A", "blob:B"]), w);
    assert.equal(notice?.photoKey, "blob:B");
    assert.equal(notice?.reason, "blur");
  });

  it("retake A when shown and B's warning shows", () => {
    let w: OnboardingPhotoQualityWarnings = {};
    w = applyOnboardingPhotoQualityInspect(w, "blob:A", bad());
    w = applyOnboardingPhotoQualityInspect(w, "blob:B", bad("blur"));
    w = removeOnboardingPhotoQualityWarning(w, "blob:A");
    w = applyOnboardingPhotoQualityInspect(w, "blob:A2", null);
    assert.equal(pickOnboardingPhotoQualityNotice(photos(["blob:A2", "blob:B"]), w)?.photoKey, "blob:B");
  });

  it("adding a good photo does not change existing warnings", () => {
    let w: OnboardingPhotoQualityWarnings = {};
    w = applyOnboardingPhotoQualityInspect(w, "blob:A", bad());
    w = applyOnboardingPhotoQualityInspect(w, "blob:good", null);
    assert.deepEqual(w["blob:A"], { reason: "too_dark", dismissed: false });
    assert.equal(w["blob:good"], undefined);
    assert.equal(
      pickOnboardingPhotoQualityNotice(photos(["blob:A", "blob:good"]), w)?.photoKey,
      "blob:A",
    );
  });

  it("fires photo_quality_warning at most once per photo key", () => {
    clearPhotoQualityWarningDedupeForTest();
    assert.equal(claimPhotoQualityWarningEmit("k-A"), true);
    assert.equal(claimPhotoQualityWarningEmit("k-A"), false);
    assert.equal(claimPhotoQualityWarningEmit("k-B"), true);
    assert.equal(claimPhotoQualityWarningEmit("k-B"), false);
    clearPhotoQualityWarningDedupeForTest();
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
    assert.equal(useOnboardingStore.getState().photos.length, 3);
    assert.equal(useOnboardingStore.getState().photos[1]!.preview, "blob:replacement");
    store.reset();
  });
});