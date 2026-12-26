import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildCreateProductBody,
  buildUpdateProductBody,
  clampUsageTip,
  draftFromProduct,
  emptyProductDraft,
  usageTipLength,
  validateProductDraft,
  type ProductDraft,
} from "@/lib/cabinet/product-form";

const full: ProductDraft = {
  name: " Kem chống nắng ",
  brand: " Skin Aqua ",
  category: "spf",
  notes: " ghi chú ",
  openedAt: "2026-10-01",
  paoMonths: 12,
  expiresAt: "2027-06-30",
  usageTime: "morning",
  usageTip: "  Thoa đều  ",
};

describe("POST body", () => {
  it("sends every filled field, trimmed", () => {
    assert.deepEqual(buildCreateProductBody(full), {
      name: "Kem chống nắng",
      brand: "Skin Aqua",
      category: "spf",
      notes: "ghi chú",
      opened_at: "2026-10-01",
      pao_months: 12,
      expires_at: "2027-06-30",
      usage_time: "morning",
      usage_tip: "Thoa đều",
    });
  });

  it("leaves empty fields out", () => {
    const body = buildCreateProductBody({ ...emptyProductDraft(), name: "SPF", usageTip: "   " });
    assert.deepEqual(body, { name: "SPF", brand: undefined, category: undefined, notes: undefined });
    assert.equal(JSON.stringify(body), '{"name":"SPF"}');
  });
});

describe("PATCH body", () => {
  it("keeps sending the fields the backend clears when omitted", () => {
    const body = buildUpdateProductBody(full);
    assert.equal(body.name, "Kem chống nắng");
    assert.equal(body.brand, "Skin Aqua");
    assert.equal(body.category, "spf");
    assert.equal(body.notes, "ghi chú");
    assert.equal(body.opened_at, "2026-10-01");
    assert.equal(body.pao_months, 12);
    assert.equal(body.usage_tip, "Thoa đều");
  });

  it("sends explicit clear values for the shelf fields", () => {
    const body = buildUpdateProductBody({ ...emptyProductDraft(), name: "SPF" });
    assert.equal(
      JSON.stringify(body),
      '{"name":"SPF","opened_at":"","pao_months":0,"expires_at":"","usage_time":"","usage_tip":""}',
    );
  });

  it("round-trips a saved product", () => {
    const draft = draftFromProduct({
      id: "p",
      user_id: "u",
      name: "Serum",
      opened_at: "2026-09-01",
      pao_months: 18,
      expires_at: "2028-01-01",
      usage_time: "evening",
      usage_tip: "2 giọt",
      created_at: "",
      updated_at: "",
    });
    const body = buildUpdateProductBody(draft);
    assert.equal(body.pao_months, 18);
    assert.equal(body.expires_at, "2028-01-01");
    assert.equal(body.usage_time, "evening");
    assert.equal(body.usage_tip, "2 giọt");
  });
});

describe("client validation", () => {
  it("accepts a complete draft and a name-only draft", () => {
    assert.equal(validateProductDraft(full), null);
    assert.equal(validateProductDraft({ ...emptyProductDraft(), name: "A" }), null);
  });

  it("names the field that is wrong", () => {
    assert.equal(validateProductDraft({ ...full, name: "  " }), "nameRequired");
    assert.equal(validateProductDraft({ ...full, openedAt: "2026-02-30" }), "openedInvalid");
    for (const paoMonths of [0, 61, 1.5]) {
      assert.equal(validateProductDraft({ ...full, paoMonths }), "paoInvalid", String(paoMonths));
    }
    assert.equal(validateProductDraft({ ...full, expiresAt: "30/06/2027" }), "expiresInvalid");
    assert.equal(
      validateProductDraft({ ...full, usageTime: "noon" as ProductDraft["usageTime"] }),
      "usageTimeInvalid",
    );
    assert.equal(validateProductDraft({ ...full, usageTip: "a".repeat(501) }), "usageTipTooLong");
  });

  it("counts the tip in code points, the way the backend does", () => {
    const emoji = "🌙".repeat(500);
    assert.equal(usageTipLength(emoji), 500);
    assert.equal(validateProductDraft({ ...full, usageTip: emoji }), null);
    assert.equal(clampUsageTip(`${emoji}x`), emoji);
  });
});
