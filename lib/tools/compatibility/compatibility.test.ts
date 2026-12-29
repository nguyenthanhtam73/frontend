import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildSitemapEntries } from "@/lib/seo";

import { COMPATIBILITY_TOOL_PATH, compatibilityToolCopy, ingredientCopy } from "./copy";
import {
  INGREDIENT_IDS,
  QUICK_PAIRS,
  checkCompatibility,
  doctorRow,
  pairRule,
  parseIngredientParam,
  withPairParams,
  type CautionRow,
  type IngredientId,
  type TipIcon,
  type WeatherTile,
} from "./engine";
import { PAIR_RULES } from "./pairs";
import { compatibilityFaqJsonLd, compatibilityWebAppJsonLd } from "./schema";

const LOCALES = ["vi", "en"] as const;
const LEVELS = ["ok", "split", "alternate", "avoid"];
const ALL_PAIRS = INGREDIENT_IDS.flatMap((a) => INGREDIENT_IDS.map((b) => [a, b] as const));

type Locale = (typeof LOCALES)[number];

/** Each table warning with the caption it sits under, so a row is read with its active. */
function cautions(a: IngredientId, b: IngredientId, locale: Locale = "vi"): (CautionRow & { text: string })[] {
  const { safety } = checkCompatibility(a, b, locale);
  assert.ok(safety.kind === "rows");
  return safety.sections.flatMap((section) =>
    section.rows.map((row) => ({
      ...row,
      text: [section.caption, row.group, ...(row.notes ?? [])].filter(Boolean).join(" | "),
    })),
  );
}

const tilesOf = (a: IngredientId, b: IngredientId, locale: Locale = "vi") =>
  checkCompatibility(a, b, locale).weather as WeatherTile[] | null;

const tipsOf = (a: IngredientId, b: IngredientId, locale: Locale = "vi"): Partial<Record<TipIcon, string>> =>
  Object.fromEntries(checkCompatibility(a, b, locale).tips.map((tip) => [tip.icon, tip.text]));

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
        const rows = cautions(a, b, locale);
        assert.ok(rows.length >= 2, where);
        assert.deepEqual(rows.at(-1), { ...doctorRow(locale), text: rows.at(-1)!.text }, where);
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
  it("warns about pregnancy in one row per pair, with the strictest label", () => {
    for (const locale of LOCALES) {
      const pregnancy = locale === "vi" ? /mang thai/i : /pregnant/i;
      for (const [a, b] of ALL_PAIRS) {
        const found = cautions(a, b, locale).filter((row) => pregnancy.test(row.group));
        const retinoid = a === "retinol" || b === "retinol";
        const bha = a === "bha" || b === "bha";
        assert.deepEqual(
          found.map((row) => row.severity),
          retinoid ? ["avoid"] : bha ? ["doctor"] : [],
          `${locale} ${a}+${b}`,
        );
      }
    }
  });

  it("never lists the same group twice", () => {
    for (const locale of LOCALES) {
      for (const [a, b] of ALL_PAIRS) {
        const groups = cautions(a, b, locale).map((row) => row.group);
        assert.equal(new Set(groups).size, groups.length, `${locale} ${a}+${b}`);
      }
    }
  });

  it("keeps «chuẩn bị có thai» for retinoids only, and BHA's ask-a-doctor inside the merged row", () => {
    const merged = cautions("bha", "retinol").find((row) => row.icon === "pregnancy")!;
    assert.equal(merged.group, "Đang mang thai, cho con bú hoặc chuẩn bị có thai");
    assert.deepEqual(merged.notes, [
      "Không dùng Retinol / Adapalene",
      "Đang mang thai hoặc cho con bú: hỏi bác sĩ trước khi dùng BHA",
    ]);
    assert.deepEqual(cautions("bha", "retinol", "en").find((row) => row.icon === "pregnancy")!.notes, [
      "Do not use Retinol / Adapalene",
      "If pregnant or breastfeeding: ask a doctor before using BHA",
    ]);
    const bhaOnly = cautions("bha", "niacinamide").find((row) => row.icon === "pregnancy")!;
    assert.equal(bhaOnly.text, "Đang mang thai hoặc cho con bú | Trước khi dùng BHA");
    assert.equal(bhaOnly.severity, "doctor");
    const retinolOnly = cautions("retinol", "niacinamide").find((row) => row.icon === "pregnancy")!;
    assert.equal(retinolOnly.text, "Đang mang thai, cho con bú hoặc chuẩn bị có thai | Retinol / Adapalene");
    assert.equal(retinolOnly.severity, "avoid");
  });

  it("keeps every other pair warning and its severity, naming the active it is about", () => {
    const expected: Partial<Record<IngredientId, [string, "avoid" | "doctor"][]>> = {
      bha: [["Từng dị ứng aspirin hoặc salicylate | BHA", "avoid"]],
      aha: [
        ["Da đang cháy nắng | Chờ da lành rồi mới dùng AHA", "avoid"],
        ["Vừa peel, laser hoặc lăn kim | Chờ da lành rồi mới dùng AHA", "avoid"],
      ],
      bpo: [["Từng sưng, ngứa hoặc nổi mẩn vì Benzoyl Peroxide", "avoid"]],
    };
    const all = Object.values(expected).flat();
    for (const [a, b] of ALL_PAIRS) {
      const rows = cautions(a, b);
      const wanted = [...new Set([a, b])].flatMap((id) => expected[id] ?? []);
      for (const [text, severity] of wanted) {
        assert.equal(rows.find((row) => row.text === text)?.severity, severity, `${a}+${b}: ${text}`);
      }
      assert.equal(rows.filter((row) => all.some(([text]) => text === row.text)).length, wanted.length, `${a}+${b}`);
    }
  });

  it("keeps «hỏi bác sĩ» rows in their own last group, apart from «tạm ngưng»", () => {
    for (const locale of LOCALES) {
      for (const [a, b] of ALL_PAIRS) {
        const { safety } = checkCompatibility(a, b, locale);
        assert.ok(safety.kind === "rows");
        for (const [index, section] of safety.sections.entries()) {
          assert.equal(section.tone, index === safety.sections.length - 1 ? "doctor" : "avoid", `${a}+${b}`);
          assert.ok(section.rows.every((row) => row.severity === section.tone), `${locale} ${a}+${b}`);
        }
      }
    }
    const { safety } = checkCompatibility("bha", "retinol", "vi");
    assert.ok(safety.kind === "rows");
    assert.deepEqual(
      safety.sections.map((section) => [section.title, section.caption]),
      [
        ["Theo hoạt chất", undefined],
        ["Tạm ngưng", "Chưa nên dùng BHA và Retinol / Adapalene khi:"],
        ["Hỏi bác sĩ trước", undefined],
      ],
    );
  });

  it("keeps an ingredient allergy warning when the pair has no group of its own", () => {
    const { safety } = checkCompatibility("niacinamide", "b5", "vi");
    assert.ok(safety.kind === "rows");
    assert.equal(safety.lead, "Cặp này không có nhóm phải tránh riêng.");
    assert.equal(cautions("niacinamide", "b5")[0]!.text, "Từng dị ứng thành phần nào trong sản phẩm");
    assert.equal(cautions("niacinamide", "b5")[0]!.severity, "avoid");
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
    const skin = ["đỏ rát", "viêm da cơ địa", "vết thương hở", "kê toa"];
    for (const [a, b] of ALL_PAIRS) {
      const rows = cautions(a, b);
      const active = actives.includes(a) || actives.includes(b);
      for (const condition of skin) {
        const row = rows.find((candidate) => candidate.group.includes(condition));
        assert.equal(Boolean(row), active, `${a}+${b}: ${condition}`);
        if (!row) continue;
        assert.equal(row.severity, "avoid", `${a}+${b}: ${condition}`);
        assert.match(row.text, /^Chưa nên dùng /);
        for (const id of [a, b]) {
          if (actives.includes(id)) assert.ok(row.text.includes(ingredientCopy(id, "vi").name), `${a}+${b}`);
        }
      }
    }
    assert.deepEqual(doctorRow("vi"), {
      icon: "treatment",
      group: "Đang điều trị bệnh da liễu",
      severity: "doctor",
      notes: ["Trước khi kết hợp"],
    });
  });

  it("labels the two severities in both languages", () => {
    assert.deepEqual(compatibilityToolCopy("vi").severity, { avoid: "Không dùng", doctor: "Hỏi bác sĩ" });
    assert.deepEqual(compatibilityToolCopy("en").severity, { avoid: "Do not use", doctor: "Ask a doctor" });
  });

  it("shows two weather tiles only for strong or sun-sensitizing pairs", () => {
    const strong: IngredientId[] = ["bha", "aha", "retinol", "bpo"];
    for (const [a, b] of ALL_PAIRS) {
      const tiles = tilesOf(a, b);
      assert.equal(Boolean(tiles), strong.includes(a) || strong.includes(b), `${a}+${b}`);
      if (tiles) {
        assert.deepEqual(tiles.map((tile) => tile.condition), ["dry", "sun"]);
        assert.match(tiles[1]!.text, /chống nắng/);
      }
    }
    assert.equal(checkCompatibility("vitamin-c", "niacinamide", "vi").weather, null);
  });

  it("keeps sunscreen mandatory in strong sun for retinoids and AHA", () => {
    for (const id of ["retinol", "aha"] as const) {
      assert.match(tilesOf(id, "bha")![1]!.text, /Bắt buộc bôi đủ/);
      assert.match(tilesOf(id, "bha", "en")![1]!.text, /Full sunscreen is a must/);
      assert.match(tipsOf(id, "bha").sun!, /^Chống nắng mỗi ngày là bắt buộc/);
      assert.match(tipsOf(id, "bha", "en").sun!, /^Sunscreen every day is a must/);
    }
  });

  it("says daily sunscreen on every pair, so a mild day is covered too", () => {
    for (const locale of LOCALES) {
      const daily = locale === "vi" ? /^Chống nắng( kỹ)? mỗi ngày/ : /^Sunscreen every day/;
      const motorbike = locale === "vi" ? /đi xe máy/ : /motorbike/;
      for (const [a, b] of ALL_PAIRS) {
        const { tips } = checkCompatibility(a, b, locale);
        const tiles = tilesOf(a, b, locale) ?? [];
        assert.equal(tips.filter((tip) => daily.test(tip.text)).length, 1, `${locale} ${a}+${b}`);
        const everywhere = [...tiles.map((tile) => tile.text), ...tips.map((tip) => tip.text)];
        assert.equal(everywhere.filter((line) => motorbike.test(line)).length, 1, `${locale} ${a}+${b}`);
      }
    }
    assert.match(tipsOf("spf", "retinol").sun!, /bôi lại sau 2–3 giờ/);
  });

  it("joins related tips into a few lines, each with its own icon", () => {
    for (const locale of LOCALES) {
      for (const [a, b] of ALL_PAIRS) {
        const { tips } = checkCompatibility(a, b, locale);
        const icons = tips.map((tip) => tip.icon);
        assert.equal(new Set(icons).size, icons.length, `${locale} ${a}+${b}`);
        assert.ok(tips.length >= 3 && tips.length <= 6, `${locale} ${a}+${b}: ${tips.length}`);
      }
    }
    assert.equal(checkCompatibility("bha", "retinol", "vi").tips.length, 5);
    assert.equal(tipsOf("bha", "retinol").start, "Bắt đầu 2–3 tối/tuần, da êm vài tuần rồi mới tăng.");
  });

  it("keeps the handling notes of vitamin C and BPO when they share a line", () => {
    const line = tipsOf("vitamin-c", "bpo")["vitamin-c"]!;
    assert.match(line, /ngả vàng nâu thì bỏ/);
    assert.match(line, /Benzoyl Peroxide làm bạc màu khăn, áo gối/);
  });

  it("keeps the stop and see-a-doctor tip last for every pair", () => {
    for (const [a, b] of ALL_PAIRS) {
      assert.deepEqual(checkCompatibility(a, b, "vi").tips.at(-1), {
        icon: "stop",
        text: "Châm chích, đỏ lâu thì ngưng; sưng hoặc nổi mụn nước thì đi khám.",
      });
    }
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
