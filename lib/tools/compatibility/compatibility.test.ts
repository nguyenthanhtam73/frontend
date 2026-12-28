import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildSitemapEntries } from "@/lib/seo";

import { COMPATIBILITY_TOOL_PATH, compatibilityToolCopy, ingredientCopy } from "./copy";
import {
  INGREDIENT_IDS,
  QUICK_PAIRS,
  checkCompatibility,
  doctorNote,
  pairRule,
  parseIngredientParam,
  withPairParams,
  type IngredientId,
} from "./engine";
import { PAIR_RULES } from "./pairs";
import { compatibilityFaqJsonLd, compatibilityWebAppJsonLd } from "./schema";

const LOCALES = ["vi", "en"] as const;
const LEVELS = ["ok", "split", "alternate", "avoid"];
const ALL_PAIRS = INGREDIENT_IDS.flatMap((a) => INGREDIENT_IDS.map((b) => [a, b] as const));

const stepsOf = (a: IngredientId, b: IngredientId, label: string) =>
  checkCompatibility(a, b, "vi").order.find((block) => block.label === label)?.steps ?? [];

describe("compatibility matrix", () => {
  it("covers the ten core ingredients once per unordered pair", () => {
    assert.equal(INGREDIENT_IDS.length, 10);
    assert.equal(Object.keys(PAIR_RULES).length, 55);
    assert.equal(ALL_PAIRS.length, 100);
  });

  it("answers all 10×10 pairs completely in both locales", () => {
    for (const locale of LOCALES) {
      for (const [a, b] of ALL_PAIRS) {
        const result = checkCompatibility(a, b, locale);
        const where = `${locale} ${a}+${b}`;
        assert.ok(LEVELS.includes(result.level), where);
        assert.ok(result.label && result.summary, where);
        assert.ok(result.why.length > 60, `${where} needs a specific reason`);
        assert.ok(result.order.length >= 1, where);
        assert.ok(result.order.every((block) => block.label && block.steps.length >= 1), where);
        assert.ok(result.cautions.length >= 1, where);
        assert.equal(result.doctorNote, doctorNote(locale), where);
        assert.ok(result.tips.length >= 3, where);
      }
    }
  });

  it("is symmetric", () => {
    for (const locale of LOCALES) {
      for (const [a, b] of ALL_PAIRS) {
        assert.deepEqual(checkCompatibility(a, b, locale), checkCompatibility(b, a, locale), `${a}+${b}`);
      }
    }
  });

  it("writes a different reason for every pair", () => {
    for (const locale of LOCALES) {
      const reasons = Object.values(PAIR_RULES).map((rule) => rule[locale]);
      assert.equal(new Set(reasons).size, reasons.length);
    }
  });

  it("maps the quick pairs to the expected levels", () => {
    assert.deepEqual(
      QUICK_PAIRS.map((pair) => [pair.label, pair.a, pair.b, checkCompatibility(pair.a, pair.b, "vi").level]),
      [
        ["Retinol + BHA", "retinol", "bha", "alternate"],
        ["Vit C + Niacinamide", "vitamin-c", "niacinamide", "ok"],
        ["AHA + BHA", "aha", "bha", "avoid"],
        ["Retinol + Vit C", "retinol", "vitamin-c", "split"],
      ],
    );
  });

  it("offers four quick pairs so a 2×2 or 1×4 grid has no orphan button", () => {
    assert.equal(QUICK_PAIRS.length, 4);
    assert.equal(new Set(QUICK_PAIRS.map((pair) => pairRule(pair.a, pair.b))).size, 4);
  });

  it("labels each card with a short name and a short benefit tag", () => {
    assert.deepEqual(
      INGREDIENT_IDS.map((id) => [ingredientCopy(id, "vi").short, ingredientCopy(id, "vi").tag]),
      [
        ["BHA", "Trị mụn"],
        ["AHA", "Tẩy da chết"],
        ["Retinol", "Chống lão hóa"],
        ["Vitamin C", "Sáng da"],
        ["Niacinamide", "Kiềm dầu"],
        ["BPO", "Chấm mụn"],
        ["Azelaic", "Mờ thâm"],
        ["B5 / HA", "Phục hồi"],
        ["Peptide", "Săn chắc"],
        ["Chống nắng", "Ban ngày"],
      ],
    );
    for (const id of INGREDIENT_IDS) {
      const { short, tag } = ingredientCopy(id, "en");
      assert.ok(short.length <= 11 && tag.length <= 14, `en ${id}: ${short} / ${tag}`);
    }
  });

  it("gives every pair its own reason that fits two phone lines", () => {
    for (const locale of LOCALES) {
      const shorts = Object.values(PAIR_RULES).map((rule) => rule.short[locale]);
      assert.equal(new Set(shorts).size, shorts.length);
      for (const short of shorts) assert.ok(short.length >= 20 && short.length <= 70, `${locale}: ${short}`);
    }
    assert.equal(checkCompatibility("bha", "retinol", "vi").summary, PAIR_RULES["bha+retinol"].short.vi);
  });

  it("names the four verdicts plainly", () => {
    const { levels } = compatibilityToolCopy("vi");
    assert.deepEqual(
      [levels.ok.label, levels.split.label, levels.alternate.label, levels.avoid.label],
      ["Dùng chung được", "Tách sáng – tối", "Dùng cách ngày", "Tránh dùng chung"],
    );
  });

  it("explains a doubled ingredient as irritation or redundancy", () => {
    for (const id of INGREDIENT_IDS) {
      const result = checkCompatibility(id, id, "vi");
      assert.equal(result.same, true);
      assert.match(result.why, /hai/i, id);
    }
    for (const id of ["bha", "aha", "retinol", "bpo", "vitamin-c", "azelaic"] as const) {
      assert.equal(checkCompatibility(id, id, "vi").level, "avoid", id);
    }
    for (const id of ["niacinamide", "b5", "peptide", "spf"] as const) {
      const result = checkCompatibility(id, id, "vi");
      assert.equal(result.level, "ok", id);
      assert.equal(result.label, compatibilityToolCopy("vi").redundantLabel, id);
    }
  });

  it("puts the night-only active in the evening and sunscreen in the morning", () => {
    const vitaminC = ingredientCopy("vitamin-c", "vi").step;
    const retinol = ingredientCopy("retinol", "vi").step;
    const spf = ingredientCopy("spf", "vi").step;
    assert.ok(stepsOf("retinol", "vitamin-c", "Sáng").includes(vitaminC));
    assert.ok(stepsOf("retinol", "vitamin-c", "Tối").includes(retinol));
    assert.equal(stepsOf("retinol", "spf", "Sáng").at(-1), spf);
    assert.ok(stepsOf("retinol", "spf", "Tối").includes(retinol));

    for (const [a, b] of ALL_PAIRS) {
      for (const block of checkCompatibility(a, b, "vi").order) {
        if (block.time === "am") {
          assert.ok(!block.steps.includes(retinol), `${a}+${b} must not put retinoid in the morning`);
          assert.ok(!block.steps.includes(ingredientCopy("aha", "vi").step), `${a}+${b}`);
        }
      }
    }
  });
});

describe("compatibility safety notes", () => {
  it("warns about pregnancy exactly when a retinoid is picked", () => {
    for (const [a, b] of ALL_PAIRS) {
      const text = checkCompatibility(a, b, "vi").cautions.join(" ");
      assert.equal(/mang thai, cho con bú hoặc chuẩn bị/.test(text), a === "retinol" || b === "retinol", `${a}+${b}`);
    }
  });

  it("schedules an alternate pair as two nights, a rest night and sunscreen", () => {
    assert.deepEqual(
      checkCompatibility("retinol", "bha", "vi").order.map((block) => [block.time, block.label, block.steps.join(" → ")]),
      [
        ["pm", "Tối 1", "Rửa mặt → BHA → Kem ẩm"],
        ["pm", "Tối 2", "Rửa mặt → Retinol → Kem ẩm"],
        ["pm", "Tối nghỉ", "Rửa mặt → Kem phục hồi"],
        ["am", "Sáng", "Chống nắng"],
      ],
    );
  });

  it("warns sore or treated skin off strong actives, by name", () => {
    const actives: IngredientId[] = ["bha", "aha", "retinol", "vitamin-c", "bpo", "azelaic"];
    for (const [a, b] of ALL_PAIRS) {
      const text = checkCompatibility(a, b, "vi").cautions.join(" ");
      const active = actives.includes(a) || actives.includes(b);
      assert.equal(/đỏ rát.*viêm da cơ địa.*vết thương hở.*kê toa/.test(text), active, `${a}+${b}`);
      for (const id of [a, b]) {
        if (actives.includes(id)) assert.ok(text.includes(ingredientCopy(id, "vi").name), `${a}+${b}`);
      }
    }
    assert.equal(
      doctorNote("vi"),
      "Nếu đang điều trị bệnh da liễu, bạn nên hỏi bác sĩ trước khi kết hợp.",
    );
  });

  it("shows a single weather line only for strong or sun-sensitizing pairs", () => {
    const strong: IngredientId[] = ["bha", "aha", "retinol", "bpo"];
    for (const [a, b] of ALL_PAIRS) {
      const { weather } = checkCompatibility(a, b, "vi");
      assert.equal(Boolean(weather), strong.includes(a) || strong.includes(b), `${a}+${b}`);
      if (weather) {
        assert.ok(!weather.includes("\n"));
        assert.match(weather, /chống nắng/);
      }
    }
    assert.equal(checkCompatibility("vitamin-c", "niacinamide", "vi").weather, null);
  });

  it("keeps Vietnamese copy plain and free of launch labels", () => {
    const blob = JSON.stringify([
      compatibilityToolCopy("vi"),
      ALL_PAIRS.map(([a, b]) => checkCompatibility(a, b, "vi")),
    ]);
    assert.doesNotMatch(blob, /hàng rào|hạ kích|purging|\bbarrier\b|\bbeta\b/iu);
  });
});

describe("shareable links", () => {
  it("parses ?a=&b= values and common aliases", () => {
    for (const id of INGREDIENT_IDS) assert.equal(parseIngredientParam(id), id);
    assert.equal(parseIngredientParam(" Retinol "), "retinol");
    assert.equal(parseIngredientParam("adapalene"), "retinol");
    assert.equal(parseIngredientParam("kem-chong-nang"), "spf");
    for (const bad of [null, undefined, "", "tretinoin-x", "constructor", "__proto__"]) {
      assert.equal(parseIngredientParam(bad), null, String(bad));
    }
  });

  it("writes picks without dropping other query params", () => {
    assert.equal(withPairParams("", "retinol", "bha"), "?a=retinol&b=bha");
    assert.equal(withPairParams("?utm_source=fb&a=aha&b=b5", null, null), "?utm_source=fb");
    assert.equal(withPairParams("?utm_source=fb", "aha", null), "?utm_source=fb&a=aha");
    assert.equal(withPairParams("", null, null), "");
  });
});

describe("compatibility tool SEO", () => {
  it("lists both locales in the sitemap with hreflang alternates", () => {
    const entries = buildSitemapEntries().filter((entry) => entry.url.endsWith(COMPATIBILITY_TOOL_PATH));
    assert.equal(entries.length, 2);
    for (const entry of entries) {
      assert.ok(entry.alternates.languages.vi?.endsWith(COMPATIBILITY_TOOL_PATH));
      assert.ok(entry.alternates.languages.en?.endsWith(`/en${COMPATIBILITY_TOOL_PATH}`));
    }
  });

  it("emits WebApplication and FAQPage data that matches the visible FAQ", () => {
    for (const locale of LOCALES) {
      const copy = compatibilityToolCopy(locale);
      assert.equal(compatibilityWebAppJsonLd(locale)["@type"], "WebApplication");
      const faq = compatibilityFaqJsonLd(locale);
      assert.equal(faq["@type"], "FAQPage");
      assert.deepEqual(
        faq.mainEntity.map((item) => [item.name, item.acceptedAnswer.text]),
        copy.faqs.map((item) => [item.question, item.answer]),
      );
    }
  });
});
