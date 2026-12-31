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
import { appendOnboardingPhotos } from "@/lib/onboarding/compress-photo";
import { shouldShowMaxPhotosHint } from "@/lib/onboarding/onboarding-max-photos";
import { readbackUncertainBodyKey } from "@/lib/onboarding/readback-uncertain-copy";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const BASE = { maxPhotos: 3, replace: false, rejectedSet: false };

const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

function pngFile(n: number): File {
  return new File([TINY_PNG], `photo-${n}.png`, { type: "image/png" });
}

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
  it("appendOnboardingPhotos keeps at most remaining image slots", async () => {
    const added: { file: File }[] = [];
    const add = (item: { file: File; preview: string }) => {
      added.push(item);
    };

    const passthrough = async (file: File) => ({ file, preview: "" });

    await appendOnboardingPhotos(
      [pngFile(1), pngFile(2), pngFile(3), pngFile(4)],
      3,
      add,
      passthrough,
    );
    assert.equal(added.length, 3, "0 existing + 4 files → 3 stored");

    const partial: { file: File }[] = [];
    await appendOnboardingPhotos(
      [pngFile(5), pngFile(6), pngFile(7)],
      1,
      (item) => {
        partial.push(item);
      },
      passthrough,
    );
    assert.equal(partial.length, 1, "remaining 1 with 3 files → 1 added");
  });

  it("shouldShowMaxPhotosHint when the pick overflowed", () => {
    const cases = [
      { beforeCount: 0, filesSelected: 4, hint: true },
      { beforeCount: 2, filesSelected: 3, hint: true },
      { beforeCount: 3, filesSelected: 1, hint: true },
      { beforeCount: 2, filesSelected: 1, hint: false },
      {
        beforeCount: 0,
        filesSelected: 2,
        replace: true,
        rejectedSet: false,
        hint: false,
      },
    ] as const;
    for (const c of cases) {
      assert.equal(
        shouldShowMaxPhotosHint({
          maxPhotos: BASE.maxPhotos,
          replace: "replace" in c ? c.replace : false,
          rejectedSet: "rejectedSet" in c ? c.rejectedSet : false,
          beforeCount: c.beforeCount,
          filesSelected: c.filesSelected,
        }),
        c.hint,
        `${c.beforeCount}+${c.filesSelected}`,
      );
    }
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