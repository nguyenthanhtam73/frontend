import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  aiBottleText,
  matchCabinetActive,
  planCabinetCheck,
  type CabinetMatchInput,
} from "@/lib/cabinet/compat-match";
import { AI_TEXT_MAX } from "@/lib/tools/compatibility/ai";
import { INGREDIENT_IDS, pairRule } from "@/lib/tools/compatibility/engine";

const bottle = (name: string, extra: Omit<CabinetMatchInput, "name"> = {}): CabinetMatchInput => ({ name, ...extra });

const read = (name: string, extra: Omit<CabinetMatchInput, "name"> = {}) => {
  const match = matchCabinetActive(bottle(name, extra));
  return match.id ?? match.reason;
};

describe("cabinet bottle → 10×10 active", () => {
  it("reads each of the ten actives from a product name", () => {
    const names = {
      bha: "Paula's Choice 2% BHA Liquid Exfoliant",
      aha: "The Ordinary Glycolic Acid 7% Toner",
      retinol: "Differin Adapalene Gel 0.1%",
      "vitamin-c": "Serum Vitamin C 15%",
      niacinamide: "The Ordinary Niacinamide 10% + Zinc 1%",
      bpo: "PanOxyl Benzoyl Peroxide Wash",
      azelaic: "Azelaic Acid 10% Suspension",
      b5: "La Roche-Posay Cicaplast Baume B5+",
      peptide: "Peptide Complex Serum",
      spf: "Anessa sữa chống nắng SPF50+",
    } as const;
    assert.deepEqual(Object.keys(names).sort(), [...INGREDIENT_IDS].sort());
    for (const [id, name] of Object.entries(names)) assert.equal(read(name), id, name);
  });

  it("knows common spellings, Vietnamese with or without marks", () => {
    assert.equal(read("Toner axit salicylic"), "bha");
    assert.equal(read("Tretinoin 0.025%"), "retinol");
    assert.equal(read("Melano CC essence"), "vitamin-c");
    assert.equal(read("Vit.C 10 serum"), "vitamin-c");
    assert.equal(read("Kem duong phuc hoi"), "b5");
    assert.equal(read("Hada Labo HA lotion"), "b5");
    assert.equal(read("Kem chong nang nang tong"), "spf");
  });

  it("reads the sunscreen category, brand and notes", () => {
    assert.equal(read("Anessa Perfect UV", { category: "spf" }), "spf");
    assert.equal(read("Serum tối", { notes: "Retinol 0.3%, mua ở Hasaki" }), "retinol");
    assert.equal(read("Lọ xanh", { brand: "Benzac" }), "bpo");
  });

  it("uses the actives the product insight identified", () => {
    const insight = {
      what_it_does: "Làm thông thoáng lỗ chân lông",
      fit: { verdict: "yes" as const, reason: "Hợp da dầu" },
      buy: { advice: "nên mua", why: "Hợp da" },
      actives: [
        { name: "Salicylic Acid", gloss: "làm sạch lỗ chân lông" },
        { name: "Niacinamide", gloss: "đỡ dầu" },
      ],
      disclaimer: "không thay bác sĩ da liễu",
    };
    assert.equal(read("La Roche-Posay Effaclar Duo", { insight }), "bha");
  });

  it("ignores ingredients the label says it leaves out", () => {
    assert.equal(read("Toner BHA không cồn"), "bha");
    assert.equal(read("Serum không chứa retinol, BHA 2%"), "bha");
    assert.equal(read("Retinol-free night serum"), "none");
    assert.equal(read("Serum giống retinol"), "none");
    assert.equal(read("Alcohol free AHA toner"), "aha");
  });

  it("does not read advice in notes as the product's own active", () => {
    assert.equal(read("Sản phẩm buổi tối", { notes: "Dùng xen kẽ với retinol" }), "none");
    assert.equal(read("Toner BHA", { notes: "Tránh dùng chung retinol. Đừng bôi cùng AHA" }), "bha");
    assert.equal(read("Sữa dưỡng", { notes: "Nhớ chống nắng ban ngày" }), "none");
  });

  it("sends doubtful bottles to AI instead of guessing", () => {
    assert.equal(read("AHA 30% + BHA 2% Peeling Solution"), "multiple");
    assert.equal(read("Retinol serum với peptide"), "multiple");
    assert.equal(read("Serum HA", { notes: "Có BHA và AHA" }), "multiple");
    assert.equal(read("Kem chống nắng Vitamin C"), "multiple");
    assert.equal(read("Tranexamic Acid + HA serum"), "unsupported");
    assert.equal(read("Toner PHA"), "unsupported");
    assert.equal(read("Gel tẩy tế bào chết HA"), "unsupported");
    assert.equal(read("Serum dịu", { notes: "Tạm ngưng sau khi da kích ứng" }), "none");
    assert.equal(read("Kem dưỡng ẩm"), "none");
    assert.equal(read("Gel hạ mụn"), "none");
  });

  it("does not take a sunscreen remover for a sunscreen", () => {
    assert.equal(read("Nước tẩy trang làm sạch kem chống nắng"), "none");
    assert.equal(read("After sun gel"), "none");
    assert.equal(read("Sữa rửa mặt chống nắng", { category: "cleanser" }), "none");
  });

  it("may drop niacinamide and B5 because they are «ok» with all ten", () => {
    for (const id of INGREDIENT_IDS) {
      assert.equal(pairRule("niacinamide", id).level, "ok", `niacinamide+${id}`);
      assert.equal(pairRule("b5", id).level, "ok", `b5+${id}`);
    }
    assert.equal(read("BHA 2% + Niacinamide"), "bha");
    assert.equal(read("Retinol 0.5% with Ceramides"), "retinol");
  });
});

describe("free table or AI", () => {
  it("answers from the table only when both bottles read cleanly, in tap order", () => {
    assert.deepEqual(planCabinetCheck(bottle("Retinol 0.3%"), bottle("Toner BHA")), {
      mode: "matrix",
      a: "retinol",
      b: "bha",
    });
  });

  it("falls back to AI when either bottle does not match", () => {
    for (const other of ["Kem dưỡng ẩm", "AHA + BHA peeling", "Arbutin serum"]) {
      assert.deepEqual(planCabinetCheck(bottle("Toner BHA"), bottle(other)), { mode: "ai" }, other);
      assert.deepEqual(planCabinetCheck(bottle(other), bottle("Toner BHA")), { mode: "ai" }, other);
    }
  });

  it("sends the product name to AI within the server's limit", () => {
    assert.equal(aiBottleText({ name: "  Kem dưỡng ẩm  " }), "Kem dưỡng ẩm");
    assert.equal([...aiBottleText({ name: "ấ".repeat(200) })].length, AI_TEXT_MAX);
  });
});
