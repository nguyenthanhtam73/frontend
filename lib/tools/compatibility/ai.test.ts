import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import {
  COMPATIBILITY_CHECK_PATH,
  COMPATIBILITY_QUOTA_PATH,
  buildCheckForm,
  fetchCompatibilityQuota,
  submitCompatibilityCheck,
  toCompatibilityError,
} from "@/lib/api/compatibility";
import { setAuthTokens } from "@/lib/auth-token";
import { installMiniDom } from "@/test/mini-dom";

import { formatNextAvailable, parseCheckResponse, parseQuota, readToolTab, toResultCard, withToolTab } from "./ai";
import { compatibilityAiCopy } from "./ai-copy";
import { BOTTLE_PHOTO_MAX_BYTES, prepareBottlePhoto } from "./bottle-photo";
import { doctorRow } from "./engine";

type Call = { url: string; method: string; headers: Record<string, string>; body: unknown };

let calls: Call[] = [];
let reply: { status: number; body: unknown } = { status: 200, body: {} };

// Never restored: a late request must not reach the real API.
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  calls.push({
    url: String(input),
    method: init?.method ?? "GET",
    headers: (init?.headers ?? {}) as Record<string, string>,
    body: init?.body,
  });
  return new Response(JSON.stringify(reply.body), {
    status: reply.status,
    headers: { "Content-Type": "application/json" },
  });
}) as typeof fetch;

const QUOTA = {
  tier: "free",
  limit: 1,
  used: 0,
  remaining: 1,
  window_hours: 168,
  next_available_at: null,
} as const;
const SPENT = { ...QUOTA, used: 1, remaining: 0, next_available_at: "2027-01-04T12:25:00Z" };

const VALID = {
  is_valid_cosmetics: true,
  item1_name: "Obagi Retinol 0.5",
  item2_name: "Paula's Choice 2% BHA",
  detected_actives: { item1: ["Retinol"], item2: ["Salicylic Acid"] },
  verdict: "am_pm",
  headline: "Nên tách sáng và tối.",
  why: "Cả hai đều dễ làm da khô.",
  order_steps: [{ label: "Buổi tối", steps: ["Rửa mặt", "Retinol"] }],
  who_should_avoid: ["Đang mang thai"],
  vietnam_weather_note: "Nhớ chống nắng.",
  irritation_tips: ["Tăng dần"],
  quota: SPENT,
};

const ok = (data: unknown) => ({ status: 200, body: { success: true, data } });
const fail = (status: number, code: string, message: string, extra: object = {}) => ({
  status,
  body: { success: false, error: { code, message }, ...extra },
});

const BOTTLES = [
  { text: "  Retinol 0.5  ", image: null },
  { text: "", image: new File([new Uint8Array([1, 2, 3])], "label.jpg", { type: "image/jpeg" }) },
] as const;

async function submitError() {
  try {
    await submitCompatibilityCheck(BOTTLES[0], BOTTLES[1]);
  } catch (err) {
    return toCompatibilityError(err);
  }
  assert.fail("expected the check to fail");
}

beforeEach(() => {
  installMiniDom();
  setAuthTokens("access-1", "refresh-1", { emit: false });
  calls = [];
});

describe("AI check API helpers", () => {
  it("reads the quota with the bearer token", async () => {
    reply = ok(QUOTA);
    assert.deepEqual(await fetchCompatibilityQuota(), QUOTA);
    assert.equal(calls.length, 1);
    assert.ok(calls[0]!.url.endsWith(COMPATIBILITY_QUOTA_PATH));
    assert.equal(calls[0]!.method, "GET");
    assert.equal(calls[0]!.headers.Authorization, "Bearer access-1");
  });

  it("rejects a quota body in the wrong shape", async () => {
    reply = ok({ tier: "gold", limit: 1, remaining: 1 });
    await assert.rejects(fetchCompatibilityQuota());
  });

  it("posts multipart fields and leaves the boundary to the browser", async () => {
    reply = ok(VALID);
    const response = await submitCompatibilityCheck(BOTTLES[0], BOTTLES[1]);
    const call = calls[0]!;
    assert.ok(call.url.endsWith(COMPATIBILITY_CHECK_PATH));
    assert.equal(call.method, "POST");
    assert.equal(call.headers.Authorization, "Bearer access-1");
    assert.equal(call.headers["Content-Type"], undefined);
    const form = call.body as FormData;
    assert.deepEqual([...form.keys()], ["item1_text", "item2_image"]);
    assert.equal(form.get("item1_text"), "Retinol 0.5");
    assert.equal((form.get("item2_image") as File).name, "label.jpg");

    assert.ok(response.valid);
    assert.equal(response.analysis.verdict, "am_pm");
    assert.deepEqual(response.analysis.detected_actives, VALID.detected_actives);
    assert.deepEqual(response.quota, SPENT);
  });

  it("sends nothing for an empty field", () => {
    assert.deepEqual([...buildCheckForm({ text: "  ", image: null }, BOTTLES[0]).keys()], ["item2_text"]);
  });

  it("keeps the refusal message and the spent quota when input is not cosmetics", async () => {
    const message = "Công cụ chỉ kiểm tra 2 sản phẩm mỹ phẩm hoặc chăm sóc da.";
    reply = ok({ is_valid_cosmetics: false, message, quota: SPENT });
    assert.deepEqual(await submitCompatibilityCheck(BOTTLES[0], BOTTLES[1]), {
      valid: false,
      message,
      quota: SPENT,
    });
  });

  it("reads QUOTA_EXCEEDED with its next time and quota", async () => {
    reply = fail(429, "QUOTA_EXCEEDED", "Bạn đã dùng hết lượt.", {
      code: "QUOTA_EXCEEDED",
      message: "Bạn đã dùng hết lượt.",
      next_available_at: SPENT.next_available_at,
      quota: SPENT,
    });
    assert.deepEqual(await submitError(), {
      kind: "quota",
      message: "Bạn đã dùng hết lượt.",
      nextAvailableAt: SPENT.next_available_at,
      quota: SPENT,
    });
    assert.equal(calls.length, 1, "a blocked check is not retried");
  });

  it("reads IP_RATE_LIMITED even while the account still has a check", async () => {
    reply = fail(429, "IP_RATE_LIMITED", "Mạng của bạn gửi quá nhiều.", {
      code: "IP_RATE_LIMITED",
      message: "Mạng của bạn gửi quá nhiều.",
      next_available_at: "2026-12-28T13:00:00Z",
      quota: QUOTA,
    });
    const error = await submitError();
    assert.equal(error.kind, "ip_limit");
    assert.equal(error.nextAvailableAt, "2026-12-28T13:00:00Z");
    assert.equal(error.quota?.remaining, 1);
  });

  it("names validation and provider errors", async () => {
    for (const [status, code, kind] of [
      [400, "missing_item", "missing_item"],
      [400, "text_too_long", "text_too_long"],
      [400, "invalid_image", "bad_image"],
      [400, "image_too_large", "image_too_large"],
      [502, "AI_UNAVAILABLE", "ai_unavailable"],
      [503, "openai_not_configured", "not_configured"],
      [500, "compatibility_error", "unknown"],
    ] as const) {
      reply = fail(status, code, "Thông báo từ máy chủ.");
      const error = await submitError();
      assert.equal(error.kind, kind, code);
      assert.equal(error.quota, null, code);
    }
  });

  it("has friendly text for every error in both languages", () => {
    for (const locale of ["vi", "en"]) {
      for (const line of Object.values(compatibilityAiCopy(locale).errors)) assert.ok(line.length > 10);
    }
  });
});

describe("AI check parsing", () => {
  it("parses premium and admin quotas", () => {
    const premium = parseQuota({ ...QUOTA, tier: "premium", limit: 10, used: 3, remaining: 7 })!;
    assert.equal(compatibilityAiCopy("vi").quotaLeft(premium), "Còn 7/10 lượt tuần này");
    const admin = parseQuota({ ...QUOTA, tier: "admin", limit: 20, remaining: 20, window_hours: 24 })!;
    assert.equal(compatibilityAiCopy("vi").quotaLeft(admin), "Còn 20/20 lượt hôm nay");
    assert.equal(compatibilityAiCopy("vi").quotaLeft(parseQuota(QUOTA)!), "Còn 1/1 lượt tuần này (Miễn phí)");
    assert.equal(compatibilityAiCopy("en").quotaLeft(parseQuota(QUOTA)!), "1 of 1 check left this week (Free)");
  });

  it("refuses answers it cannot render", () => {
    assert.equal(parseCheckResponse(null), null);
    assert.equal(parseCheckResponse({ ...VALID, verdict: "maybe" }), null);
    assert.equal(parseCheckResponse({ ...VALID, is_valid_cosmetics: "yes" }), null);
  });

  it("maps each verdict onto the four-level card", () => {
    for (const [verdict, level] of [
      ["ok", "ok"],
      ["am_pm", "split"],
      ["alternate", "alternate"],
      ["avoid", "avoid"],
    ] as const) {
      const response = parseCheckResponse({ ...VALID, verdict });
      assert.ok(response?.valid);
      const card = toResultCard(response.analysis, "vi");
      assert.equal(card.level, level);
      assert.equal(card.summary, VALID.headline);
      assert.deepEqual(card.safety, {
        kind: "text",
        lines: VALID.who_should_avoid,
        doctor: doctorRow("vi"),
        doctorTitle: "Hỏi bác sĩ trước",
      });
      assert.deepEqual(card.order, [{ ...VALID.order_steps[0], time: "pm" }]);
    }
  });

  it("picks a sun or a moon from the server's block label", () => {
    const labels = ["Buổi sáng", "Mỗi tối", "Sáng và tối", "Night one", "AM", "Tuần đầu"];
    const response = parseCheckResponse({
      ...VALID,
      order_steps: labels.map((label) => ({ label, steps: ["Rửa mặt"] })),
    });
    assert.ok(response?.valid);
    assert.deepEqual(
      toResultCard(response.analysis, "vi").order.map((block) => block.time),
      ["am", "pm", "any", "pm", "am", "any"],
    );
  });

  it("does not print the doctor line twice", () => {
    const response = parseCheckResponse({ ...VALID, who_should_avoid: ["Hỏi bác sĩ trước khi dùng."] });
    assert.ok(response?.valid);
    assert.deepEqual(toResultCard(response.analysis, "vi").safety, {
      kind: "text",
      lines: ["Hỏi bác sĩ trước khi dùng."],
      doctor: null,
      doctorTitle: "Hỏi bác sĩ trước",
    });
  });

  it("formats the next check in Vietnam time", () => {
    const now = Date.parse("2026-12-28T13:25:00Z");
    assert.deepEqual(formatNextAvailable("2027-01-04T12:25:00Z", "vi", now), {
      relative: "sau khoảng 6 ngày 23 giờ",
      absolute: "19:25 Thứ Hai, 04/01 (giờ Việt Nam)",
    });
    assert.equal(formatNextAvailable("2026-12-28T14:00:00Z", "en", now)?.relative, "in about 35 minutes");
    assert.equal(formatNextAvailable("2026-12-28T15:30:00Z", "vi", now)?.relative, "sau khoảng 2 giờ 5 phút");
    assert.equal(formatNextAvailable("2026-12-28T13:00:00Z", "vi", now)?.relative, "ngay bây giờ");
    assert.equal(formatNextAvailable(null, "vi", now), null);
    assert.equal(formatNextAvailable("soon", "vi", now), null);
  });

  it("keeps the tab in the URL without dropping the shared pair", () => {
    assert.equal(readToolTab("?tab=ai"), "ai");
    assert.equal(readToolTab("?a=bha&b=aha"), "actives");
    assert.equal(withToolTab("?a=bha&b=aha", "ai"), "?a=bha&b=aha&tab=ai");
    assert.equal(withToolTab("?tab=ai", "actives"), "");
  });
});

describe("bottle photo preparation", () => {
  const photo = new File([new Uint8Array(10)], "bottle.png", { type: "image/png" });
  const jpeg = (bytes: number) => new File([new Uint8Array(bytes)], "bottle.jpg", { type: "image/jpeg" });

  it("re-encodes to a 1280px JPEG at 0.8", async () => {
    const seen: unknown[] = [];
    const result = await prepareBottlePhoto(photo, async (_file, options) => {
      seen.push(options);
      return jpeg(100);
    });
    assert.ok("file" in result);
    assert.deepEqual(seen, [
      {
        maxEdge: 1280,
        quality: 0.8,
        allowSkip: false,
        orientFromExif: true,
        background: "#ffffff",
        fallbackBaseName: "label",
      },
    ]);
  });

  it("re-encodes from the original on a 1024px fallback when the first pass exceeds the cap", async () => {
    const sources: File[] = [];
    const result = await prepareBottlePhoto(photo, async (file, options) => {
      sources.push(file);
      if (sources.length === 1) {
        return jpeg(BOTTLE_PHOTO_MAX_BYTES + 1);
      }
      assert.deepEqual(options, {
        maxEdge: 1024,
        quality: 0.7,
        allowSkip: false,
        orientFromExif: true,
        background: "#ffffff",
        fallbackBaseName: "label",
      });
      return jpeg(100);
    });
    assert.ok("file" in result);
    assert.equal(sources.length, 2);
    assert.equal(sources[0], photo);
    assert.equal(sources[1], photo);
  });

  it("gives up when both encode passes exceed the upload cap", async () => {
    assert.deepEqual(
      await prepareBottlePhoto(photo, async () => jpeg(BOTTLE_PHOTO_MAX_BYTES + 1)),
      { error: "too_large" },
    );
  });

  it("rejects other formats and unreadable files", async () => {
    const gif = new File([new Uint8Array(3)], "a.gif", { type: "image/gif" });
    assert.deepEqual(await prepareBottlePhoto(gif, async () => jpeg(1)), { error: "invalid_type" });
    assert.deepEqual(
      await prepareBottlePhoto(photo, async () => {
        throw new Error("decode");
      }),
      { error: "unreadable" },
    );
  });
});
