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
    const result = await tryReplaceOnboardingPhotoAt(
      0,
      new File(["x"], "x.txt", { type: "text/plain" }),
      (i, it) => store.replacePhotoAt(i, it),
    );
    assert.equal(result.status, "ignored_non_image");
    assert.deepEqual(useOnboardingStore.getState().photos[0], before);
    store.reset();
  });

  it("keeps the old photo when compress fails", async () => {
    const store = useOnboardingStore.getState();
    store.reset();
    store.addPhoto(item("keep"));
    const before = useOnboardingStore.getState().photos[0]!;
    const result = await tryReplaceOnboardingPhotoAt(
      0,
      new File(["bad"], "bad.jpg", { type: "image/jpeg" }),
      (i, it) => store.replacePhotoAt(i, it),
      async () => {
        throw new Error("decode failed");
      },
    );
    assert.equal(result.status, "failed");
    assert.deepEqual(useOnboardingStore.getState().photos[0], before);
    store.reset();
  });

  it("replaces in place and revokes the previous preview via the store", async () => {
    const store = useOnboardingStore.getState();
    store.reset();
    store.addPhoto(item("old"));
    const result = await tryReplaceOnboardingPhotoAt(
      0,
      new File(["n"], "new.jpg", { type: "image/jpeg" }),
      (i, it) => store.replacePhotoAt(i, it),
      async () => item("new"),
    );
    assert.equal(result.status, "replaced");
    assert.equal(useOnboardingStore.getState().photos[0]!.preview, "blob:new");
    store.reset();
  });
});