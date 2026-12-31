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
import {
  maxPhotosHintReducer,
  photosAfterSelection,
  shouldShowMaxPhotosHint,
} from "@/lib/onboarding/onboarding-max-photos";
import { readbackUncertainBodyKey } from "@/lib/onboarding/readback-uncertain-copy";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const BASE = { maxPhotos: 3, replace: false, rejectedSet: false };

function readOnboarding(locale: "vi" | "en") {
  const json = JSON.parse(
    fs.readFileSync(path.join(ROOT, "messages", `${locale}.json`), "utf8"),
  ) as {
    onboarding: {
      step1: { subtitle: string; photosOptional: string };
      readbackUncertain: { body: string; bodyNoQuestions: string };
      photoGuide: Record<string, string>;
      photos: Record<string, string>;
      aiLoading: { photoCountErrorTitle: string; errorTitle: string };
    };
  };
  return json.onboarding;
}

describe("onboarding cleanup", () => {
  it("keeps up to 3 photos and shows hint when the pick overflowed", () => {
    const cases = [
      { beforeCount: 0, filesSelected: 4, after: 3, hint: true },
      { beforeCount: 2, filesSelected: 3, after: 3, hint: true },
      { beforeCount: 3, filesSelected: 1, after: 3, hint: true },
    ];
    for (const c of cases) {
      assert.equal(
        photosAfterSelection({ ...BASE, beforeCount: c.beforeCount, filesSelected: c.filesSelected }),
        c.after,
        `after ${c.beforeCount}+${c.filesSelected}`,
      );
      assert.equal(
        shouldShowMaxPhotosHint({
          ...BASE,
          beforeCount: c.beforeCount,
          filesSelected: c.filesSelected,
        }),
        c.hint,
        `hint ${c.beforeCount}+${c.filesSelected}`,
      );
    }
  });

  it("clears max-photos hint after a fitting pick or when count drops below max", () => {
    let hint = true;
    hint = maxPhotosHintReducer(hint, { type: "select_start" });
    assert.equal(hint, false);

    hint = maxPhotosHintReducer(hint, {
      type: "select_end",
      overflow: shouldShowMaxPhotosHint({
        ...BASE,
        beforeCount: 2,
        filesSelected: 1,
      }),
    });
    assert.equal(hint, false, "one slot left, one file fits");

    hint = true;
    hint = maxPhotosHintReducer(hint, { type: "select_start" });
    hint = maxPhotosHintReducer(hint, {
      type: "select_end",
      overflow: shouldShowMaxPhotosHint({
        ...BASE,
        beforeCount: 0,
        filesSelected: 2,
        replace: true,
        rejectedSet: false,
      }),
    });
    assert.equal(hint, false, "replace with two files");

    hint = true;
    hint = maxPhotosHintReducer(hint, { type: "count_changed", count: 2, max: 3 });
    assert.equal(hint, false);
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

  it("uncertain readback body key with vs without clarify questions", () => {
    assert.equal(readbackUncertainBodyKey([" Da đỏ? "]), "readbackUncertain.body");
    assert.equal(readbackUncertainBodyKey([]), "readbackUncertain.bodyNoQuestions");
    assert.equal(readbackUncertainBodyKey(["  "]), "readbackUncertain.bodyNoQuestions");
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
    assert.doesNotMatch(vi.readbackUncertain.bodyNoQuestions, /chụp thêm|dưới đây/i);
    assert.match(
      vi.readbackUncertain.bodyNoQuestions,
      /gợi ý ban đầu/,
    );

    const en = readOnboarding("en");
    assert.equal(en.step1.photosOptional, "Photos");
    assert.doesNotMatch(en.step1.subtitle, /optional/i);
    assert.equal(en.aiLoading.photoCountErrorTitle, "Photo count not accepted");
    assert.doesNotMatch(en.readbackUncertain.body, /add the shots/i);
    assert.equal(
      en.readbackUncertain.bodyNoQuestions,
      "From this photo a few groups look alike, so the read below is a first guess.",
    );
  });
});