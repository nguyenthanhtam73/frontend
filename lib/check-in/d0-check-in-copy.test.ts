import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function readCheckIn(locale: "vi" | "en") {
  const json = JSON.parse(
    fs.readFileSync(path.join(ROOT, "messages", `${locale}.json`), "utf8"),
  ) as {
    checkIn: Record<string, string> & {
      firstVisit: Record<string, string>;
    };
  };
  return json.checkIn;
}

describe("D0 never_checked_in check-in copy", () => {
  it("VI photo control names both modes once and uses one merged privacy line", () => {
    const vi = readCheckIn("vi");
    assert.equal(vi.modeTogglePhoto, "Ghi có ảnh");
    assert.equal(vi.modeToggleSkip, "Ghi không ảnh");
    assert.equal(vi.d0SkipDefaultNote, "Ghi không ảnh — lần đầu");
    assert.equal(vi.photoPrivacyLine, "Ảnh chỉ dùng để phân tích da, giữ riêng tư.");
    assert.equal(vi.photoEmptyFront, "");
    assert.equal(vi.pageSub, vi.d0PageSub);
  });

  it("EN uses one merged privacy line on check-in", () => {
    const en = readCheckIn("en");
    assert.equal(
      en.photoPrivacyLine,
      "Photos are for skin analysis only and stay private.",
    );
    assert.equal(en.pageSub, en.d0PageSub);
  });

  it("register reassurance uses the short blurred-share line", () => {
    for (const [locale, expected] of [
      [
        "vi",
        "Miễn phí · Ảnh gốc giữ riêng tư — chỉ bản làm mờ công khai khi bạn chia sẻ",
      ],
      [
        "en",
        "Free · Original photos stay private — only a blurred copy goes public when you share",
      ],
    ] as const) {
      const json = JSON.parse(
        fs.readFileSync(path.join(ROOT, "messages", `${locale}.json`), "utf8"),
      ) as { auth: { registerReassurance: string } };
      assert.equal(json.auth.registerReassurance, expected);
    }
  });

  it("does not claim photos are never posted publicly", () => {
    const banned = [
      "Ảnh được giữ riêng tư, không đăng công khai",
      "không đăng công khai",
      "không được đăng công khai",
      "not posted publicly",
      "never posted publicly",
      "Photos stay private and are not posted publicly",
      "Photos stay private and are never posted publicly",
      "Ảnh của bạn được bảo vệ, link tự hết hạn sau 1 tiếng.",
      "link tự hết hạn",
      "Your photos are protected; links expire after 1 hour.",
      "links expire after 1 hour",
    ];
    for (const locale of ["vi", "en"] as const) {
      const raw = fs.readFileSync(path.join(ROOT, "messages", `${locale}.json`), "utf8");
      for (const phrase of banned) {
        assert.equal(
          raw.includes(phrase),
          false,
          `${locale}.json still contains ${JSON.stringify(phrase)}`,
        );
      }
    }
  });

  it("says one face photo is enough in the photo control title (VI and EN)", () => {
    const vi = readCheckIn("vi");
    const en = readCheckIn("en");
    assert.match(vi.photoTitle, /một tấm ảnh mặt là đủ/i);
    assert.match(vi.photoHint, /ánh sáng tự nhiên/i);
    assert.equal(vi.firstVisit.body.includes("một tấm ảnh mặt là đủ"), false);
    assert.match(en.photoTitle, /one face photo is enough/i);
    assert.match(en.photoHint, /natural light/i);
    assert.equal(en.firstVisit.body.toLowerCase().includes("one face photo is enough"), false);
  });

});
