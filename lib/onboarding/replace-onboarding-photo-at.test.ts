import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { useOnboardingStore } from "@/lib/stores/onboarding-store";

import { tryReplaceOnboardingPhotoAt } from "./replace-onboarding-photo-at";

describe("tryReplaceOnboardingPhotoAt", () => {
  const item = (id: string): { file: File; preview: string } => ({
    file: new File([id], `${id}.jpg`, { type: "image/jpeg" }),
    preview: `blob:${id}`,
  });

  it("ignores non-image files without replacing", async () => {
    const store = useOnboardingStore.getState();
    store.reset();
    store.addPhoto(item("a"));
    const before = useOnboardingStore.getState().photos[0]!;
    let replaceCalls = 0;
    const result = await tryReplaceOnboardingPhotoAt(
      0,
      new File(["x"], "x.txt", { type: "text/plain" }),
      () => {
        replaceCalls += 1;
      },
    );
    assert.equal(result.status, "ignored_non_image");
    assert.equal(replaceCalls, 0);
    assert.deepEqual(useOnboardingStore.getState().photos[0], before);
    store.reset();
  });

  it("keeps the old photo when decode fails", async () => {
    const store = useOnboardingStore.getState();
    store.reset();
    store.addPhoto(item("keep"));
    const before = useOnboardingStore.getState().photos[0]!;
    let replaceCalls = 0;
    const result = await tryReplaceOnboardingPhotoAt(
      0,
      new File(["bad"], "bad.jpg", { type: "image/jpeg" }),
      () => {
        replaceCalls += 1;
      },
      {
        decodeImageFile: async () => {
          throw new Error("decode failed");
        },
        compressPhoto: async () => item("never"),
      },
    );
    assert.equal(result.status, "failed");
    assert.equal(replaceCalls, 0);
    assert.deepEqual(useOnboardingStore.getState().photos[0], before);
    store.reset();
  });

  it("keeps the old photo when compress fails after decode", async () => {
    const store = useOnboardingStore.getState();
    store.reset();
    store.addPhoto(item("keep"));
    const before = useOnboardingStore.getState().photos[0]!;
    let replaceCalls = 0;
    const result = await tryReplaceOnboardingPhotoAt(
      0,
      new File(["bad"], "bad.jpg", { type: "image/jpeg" }),
      () => {
        replaceCalls += 1;
      },
      {
        decodeImageFile: async () => {},
        compressPhoto: async () => {
          throw new Error("compress failed");
        },
      },
    );
    assert.equal(result.status, "failed");
    assert.equal(replaceCalls, 0);
    assert.deepEqual(useOnboardingStore.getState().photos[0], before);
    store.reset();
  });

  it("replaces in place when decode and compress succeed", async () => {
    const store = useOnboardingStore.getState();
    store.reset();
    store.addPhoto(item("old"));
    const result = await tryReplaceOnboardingPhotoAt(
      0,
      new File(["n"], "new.jpg", { type: "image/jpeg" }),
      (i, it) => store.replacePhotoAt(i, it),
      {
        decodeImageFile: async () => {},
        compressPhoto: async () => item("new"),
      },
    );
    assert.equal(result.status, "replaced");
    assert.equal(useOnboardingStore.getState().photos[0]!.preview, "blob:new");
    store.reset();
  });
});