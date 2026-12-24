import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ApiError } from "@/lib/api-client";
import { skinCheckSubmitErrorText } from "@/lib/check-in/submit-error";
import type { CreateSkinCheckResponseDTO } from "@/lib/types/skin-check";

import { clipSentences, skinSheetView, skinWaterState, summarizeSkinResult } from "./tree-skin-check";

const tree = { canWater: false, reason: null, bloomed: false, waters: 0 } as const;

function payload(coach: CreateSkinCheckResponseDTO["analysis"]["coach"]): CreateSkinCheckResponseDTO {
  return {
    check: { id: "c1", user_id: "u1", visibility: "private", check_date: "2026-12-24", created_at: "2026-12-24T01:00:00Z" },
    analysis: { id: "a1", skin_check_id: "c1", status: "completed", coach },
    image_urls: ["/p.jpg"],
  };
}

describe("skinWaterState", () => {
  it("follows the server's reason", () => {
    assert.equal(skinWaterState(null, false), "none");
    assert.equal(skinWaterState({ ...tree, reason: "needs_skin_check" }, false), "locked");
    assert.equal(skinWaterState({ ...tree, canWater: true }, false), "ready");
    assert.equal(skinWaterState({ ...tree, canWater: true }, true), "watering");
    assert.equal(skinWaterState({ ...tree, reason: "already_watered" }, false), "watered");
    assert.equal(skinWaterState({ ...tree, waters: 2 }, false), "watered");
    assert.equal(skinWaterState({ ...tree, reason: "bloomed", bloomed: true }, false), "bloomed");
    assert.equal(skinWaterState({ ...tree, reason: "room_ended" }, false), "ended");
  });
});

describe("skinSheetView", () => {
  it("shows the camera only while the pot waits on a skin check", () => {
    assert.equal(skinSheetView("idle", "locked"), "capture");
    assert.equal(skinSheetView("idle", "none"), "capture");
    for (const water of ["ready", "watering", "watered", "bloomed", "ended"] as const) {
      assert.equal(skinSheetView("idle", water), "pot");
    }
  });

  it("keeps a check-in on screen whatever the pot says", () => {
    assert.equal(skinSheetView("submitting", "locked"), "analyzing");
    assert.equal(skinSheetView("processing", "ready"), "analyzing");
    assert.equal(skinSheetView("completed", "ready"), "result");
    assert.equal(skinSheetView("completed", "watered"), "result");
    assert.equal(skinSheetView("timeout", "ready"), "timeout");
    assert.equal(skinSheetView("failed", "locked"), "failed");
  });
});

describe("summarizeSkinResult", () => {
  it("keeps three todos, the sent gauges, and the streak", () => {
    const data = payload({
      situation_summary: "Da hôm nay hơi khô ở hai má.",
      skin_score_gauges: { overall: 0.7, hydration: 0.3 },
      care_suggestions: ["Rửa mặt dịu", "Bôi ẩm", "Chống nắng", "Ngủ sớm"].map((step) => ({ slot: "today", step })),
    });
    data.streak = { auto_freeze_applied: false, current_streak: 4, freezes_available: 1 };
    const summary = summarizeSkinResult(data);
    assert.equal(summary.headline, "Da hôm nay hơi khô ở hai má.");
    assert.deepEqual(summary.gauges, [
      { key: "overall", value: 0.7 },
      { key: "hydration", value: 0.3 },
    ]);
    assert.deepEqual(summary.todos, ["Rửa mặt dịu", "Bôi ẩm", "Chống nắng"]);
    assert.equal(summary.streakDays, 4);
    assert.equal(summary.evidence, "ok");
  });

  it("falls back to tips and survives an empty coach", () => {
    assert.deepEqual(summarizeSkinResult(payload({ improvements: [{ tip: "Uống nước", why: "" }] })).todos, ["Uống nước"]);
    const empty = summarizeSkinResult(payload(undefined));
    assert.equal(empty.headline, "");
    assert.deepEqual(empty.gauges, []);
    assert.equal(empty.streakDays, null);
  });

  it("clips a long read at a sentence, then at a word", () => {
    assert.equal(clipSentences("Một câu ngắn. Câu thứ hai dài hơn nhiều.", 20), "Một câu ngắn.");
    assert.equal(clipSentences("mot hai ba bon nam sau", 12), "mot hai ba…");
  });
});

describe("skinCheckSubmitErrorText", () => {
  const t = (key: string) => key;

  it("maps the POST failures the check-in page reports", () => {
    const text = (err: unknown, skip = false) => skinCheckSubmitErrorText(err, skip, t);
    assert.equal(text(new Error("boom")), "submitErrorNetwork");
    assert.equal(text(new ApiError("unauthorized", { status: 401 })), "needAuth");
    assert.equal(text(new ApiError("api", { status: 413 })), "photoErrorTooLargeShort");
    assert.equal(text(new ApiError("api", { status: 400, code: "moderation_failed" })), "photoErrorModeration");
    assert.equal(text(new ApiError("api", { status: 400, code: "missing_images" }), true), "submitErrorMissingImages");
    assert.equal(text(new ApiError("server", { status: 500 })), "submitErrorNetwork");
    assert.equal(text(new ApiError("api", { status: 422 })), "submitErrorGeneric");
  });
});
