import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  CARE_STEPS,
  COSMETIC_KINDS,
  filterShelf,
  resolveCosmeticKind,
  resolveUsageTime,
  suggestedUsageTime,
  summarizeShelf,
} from "@/lib/cabinet/usage-guide";
import type { WardrobeProductDTO } from "@/lib/types/wardrobe";
import en from "../../messages/en.json";
import vi from "../../messages/vi.json";

const TODAY = "2026-12-25";

function product(partial: Partial<WardrobeProductDTO> & { id: string }): WardrobeProductDTO {
  return { user_id: "u", name: "Món", created_at: "", updated_at: "", ...partial };
}

describe("resolveCosmeticKind", () => {
  it("follows the saved category", () => {
    for (const category of ["cleanser", "toner", "serum", "moisturizer", "spf", "treatment", "mask"]) {
      assert.equal(resolveCosmeticKind(category, "Món"), category);
    }
    assert.equal(resolveCosmeticKind(undefined, "Món"), "other");
    assert.equal(resolveCosmeticKind("made-up", "Món"), "other");
  });

  it("reads makeup remover, exfoliant and spot care from the name", () => {
    assert.equal(resolveCosmeticKind("cleanser", "Nước tẩy trang Bioderma"), "remover");
    assert.equal(resolveCosmeticKind("other", "Micellar water"), "remover");
    assert.equal(resolveCosmeticKind("treatment", "2% BHA Liquid"), "exfoliant");
    assert.equal(resolveCosmeticKind("", "Gel tẩy tế bào chết"), "exfoliant");
    assert.equal(resolveCosmeticKind("treatment", "Gel chấm mụn"), "spot");
  });

  it("keeps a face wash a face wash, and a sunscreen a sunscreen", () => {
    assert.equal(resolveCosmeticKind("cleanser", "Sữa rửa mặt BHA"), "cleanser");
    assert.equal(resolveCosmeticKind("cleanser", "Sữa rửa mặt tẩy trang 2 trong 1"), "cleanser");
    assert.equal(resolveCosmeticKind("spf", "Kem chống nắng AHA"), "spf");
    assert.equal(resolveCosmeticKind("moisturizer", "Kem dưỡng PHA"), "moisturizer");
  });

  it("guesses from the name when no category was chosen", () => {
    assert.equal(resolveCosmeticKind(undefined, "Kem chống nắng"), "spf");
    assert.equal(resolveCosmeticKind("", "Nước hoa hồng"), "toner");
    assert.equal(resolveCosmeticKind("", "Mặt nạ đất sét"), "mask");
  });
});

describe("usage time", () => {
  it("suggests by category", () => {
    assert.equal(suggestedUsageTime("spf", ""), "morning");
    assert.equal(suggestedUsageTime("remover", ""), "evening");
    assert.equal(suggestedUsageTime("cleanser", ""), "both");
    assert.equal(suggestedUsageTime("moisturizer", ""), "both");
  });

  it("puts retinoids at night and vitamin C in the morning", () => {
    assert.equal(suggestedUsageTime("serum", "Retinol 0.3%"), "evening");
    assert.equal(suggestedUsageTime("treatment", "Vitamin C 15%"), "morning");
    assert.equal(suggestedUsageTime("serum", "Niacinamide"), "both");
  });

  it("prefers what the user saved", () => {
    assert.deepEqual(resolveUsageTime({ name: "", category: "spf", usage_time: "both" }), {
      time: "both",
      suggested: false,
    });
    assert.deepEqual(resolveUsageTime({ name: "", category: "spf" }), { time: "morning", suggested: true });
  });
});

describe("care steps and default tips", () => {
  it("numbers the steps in application order", () => {
    assert.deepEqual(
      (["cleanser", "toner", "serum", "moisturizer", "spf"] as const).map((kind) => CARE_STEPS[kind].step),
      [1, 2, 3, 4, 5],
    );
    assert.equal(CARE_STEPS.other.step, null);
  });

  it("ships a step tag and a one-line tip for every kind, in both languages", () => {
    for (const messages of [vi, en]) {
      const shelf = messages.cabinet.shelf;
      for (const kind of COSMETIC_KINDS) {
        assert.ok(shelf.steps[kind], kind);
        assert.ok(shelf.tips[kind], kind);
        assert.doesNotMatch(shelf.tips[kind], /\n/);
      }
    }
    assert.equal(vi.cabinet.shelf.steps.cleanser, "Bước 1 · Làm sạch");
    assert.equal(vi.cabinet.shelf.steps.spf, "Bước 5 · Chống nắng");
    assert.equal(
      vi.cabinet.shelf.tips.spf,
      "Thoa đủ 2 đốt ngón tay trước khi ra nắng 15 phút, thoa lại sau 2–3 giờ",
    );
  });

  it("keeps Vietnamese shelf copy free of «routine»", () => {
    assert.doesNotMatch(JSON.stringify(vi.cabinet.shelf), /routine/i);
  });
});

describe("shelf summary and quick filters", () => {
  const shelf = [
    product({ id: "spf", category: "spf", expires_at: "2027-01-01" }),
    product({ id: "moist", category: "moisturizer" }),
    product({ id: "remover", name: "Tẩy trang", category: "cleanser", expires_at: "2026-12-01" }),
    product({ id: "wash", category: "cleanser" }),
    product({ id: "night", category: "moisturizer", usage_time: "evening" }),
  ];
  const ids = (list: WardrobeProductDTO[]) => list.map((item) => item.id);

  it("counts running-out and past-due items", () => {
    assert.deepEqual(summarizeShelf(shelf, TODAY), { total: 5, soon: 1, expired: 1 });
  });

  it("orders the morning and evening shelf by step", () => {
    assert.deepEqual(ids(filterShelf(shelf, "morning", TODAY)), ["wash", "moist", "spf"]);
    assert.deepEqual(ids(filterShelf(shelf, "evening", TODAY)), ["remover", "wash", "moist", "night"]);
  });

  it("keeps server order for all, and only dated problems under attention", () => {
    assert.deepEqual(ids(filterShelf(shelf, "all", TODAY)), ids(shelf));
    assert.deepEqual(ids(filterShelf(shelf, "attention", TODAY)), ["spf", "remover"]);
  });
});
