import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import {
  isPhotoCountErrorMessage,
  onboardingAiErrorKindFromResponse,
  onboardingAiErrorTitleKey,
} from "@/lib/onboarding/onboarding-ai";
import { onboardingMaxPhotosRejected } from "@/lib/onboarding/onboarding-max-photos";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function readOnboarding(locale: "vi" | "en") {
  const json = JSON.parse(
    fs.readFileSync(path.join(ROOT, "messages", `${locale}.json`), "utf8"),
  ) as {
    onboarding: {
      step1: { subtitle: string; photosOptional: string };
      readbackUncertain: { body: string };
      photoGuide: Record<string, string>;
      photos: Record<string, string>;
      aiLoading: { photoCountErrorTitle: string; errorTitle: string };
    };
  };
  return json.onboarding;
}

describe("onboarding cleanup", () => {
  it("rejects staging beyond the max photo count", () => {
    assert.equal(
      onboardingMaxPhotosRejected({
        beforeCount: 3,
        maxPhotos: 3,
        filesSelected: 1,
        replace: false,
        rejectedSet: false,
      }),
      true,
    );
    assert.equal(
      onboardingMaxPhotosRejected({
        beforeCount: 2,
        maxPhotos: 3,
        filesSelected: 2,
        replace: false,
        rejectedSet: false,
      }),
      true,
    );
    assert.equal(
      onboardingMaxPhotosRejected({
        beforeCount: 1,
        maxPhotos: 3,
        filesSelected: 2,
        replace: false,
        rejectedSet: false,
      }),
      false,
    );
  });

  it("maps 400 image-count bodies to photo_count and uses the photo-count title", () => {
    const res = new Response(
      JSON.stringify({
        error: { message: "send between 1 and 3 face images" },
      }),
      { status: 400 },
    );
    const json = { error: { message: "send between 1 and 3 face images" } };
    assert.equal(onboardingAiErrorKindFromResponse(res, json), "photo_count");
    assert.equal(onboardingAiErrorTitleKey("photo_count"), "aiLoading.photoCountErrorTitle");
    assert.equal(onboardingAiErrorTitleKey("timeout"), "aiLoading.errorTitle");
    assert.equal(isPhotoCountErrorMessage("Too many images uploaded"), true);
  });

  it("VI/EN copy: one optional badge, no removed keys, uncertain without extra photos", () => {
    for (const locale of ["vi", "en"] as const) {
      const raw = fs.readFileSync(path.join(ROOT, "messages", `${locale}.json`), "utf8");
      assert.equal(raw.includes("goodOblique"), false, `${locale} still has goodOblique`);
      assert.equal(raw.includes('"needMore"'), false, `${locale} still has photos.needMore`);
    }
    const vi = readOnboarding("vi");
    assert.equal(vi.step1.subtitle, "Chọn mục tiêu và vấn đề da chính để AI gợi ý chính xác hơn.");
    assert.equal(vi.step1.photosOptional, "Chụp ảnh");
    assert.doesNotMatch(vi.step1.subtitle, /tùy chọn/i);
    assert.equal(vi.aiLoading.photoCountErrorTitle, "Số ảnh chưa hợp lệ");
    assert.doesNotMatch(vi.readbackUncertain.body, /chụp thêm/i);

    const en = readOnboarding("en");
    assert.equal(en.step1.photosOptional, "Photos");
    assert.doesNotMatch(en.step1.subtitle, /optional/i);
    assert.equal(en.aiLoading.photoCountErrorTitle, "Photo count not accepted");
    assert.doesNotMatch(en.readbackUncertain.body, /add the shots/i);
  });
});