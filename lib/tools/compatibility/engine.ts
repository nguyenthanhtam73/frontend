import { compatibilityToolCopy, ingredientCopy, toolLocale, type ToolLocale } from "./copy";
import {
  INGREDIENT_IDS,
  PAIR_RULES,
  type CompatibilityLevel,
  type IngredientId,
  type PairRule,
} from "./pairs";

export { INGREDIENT_IDS, type CompatibilityLevel, type IngredientId };

export const QUICK_PAIRS: readonly { label: string; a: IngredientId; b: IngredientId }[] = [
  { label: "Retinol + BHA", a: "retinol", b: "bha" },
  { label: "Vitamin C + Niacinamide", a: "vitamin-c", b: "niacinamide" },
  { label: "AHA + BHA", a: "aha", b: "bha" },
  { label: "Retinol + Vitamin C", a: "retinol", b: "vitamin-c" },
  { label: "Adapalene + B5", a: "retinol", b: "b5" },
  { label: "BHA + Niacinamide", a: "bha", b: "niacinamide" },
];

const PARAM_ALIASES: Record<string, IngredientId> = {
  adapalene: "retinol",
  retinoid: "retinol",
  salicylic: "bha",
  glycolic: "aha",
  lactic: "aha",
  vitc: "vitamin-c",
  "benzoyl-peroxide": "bpo",
  ha: "b5",
  ceramide: "b5",
  panthenol: "b5",
  sunscreen: "spf",
  "kem-chong-nang": "spf",
};

/** Reads one `?a=` / `?b=` value. Unknown values are ignored. */
export function parseIngredientParam(value: string | null | undefined): IngredientId | null {
  const key = value?.trim().toLowerCase();
  if (!key) return null;
  if ((INGREDIENT_IDS as readonly string[]).includes(key)) return key as IngredientId;
  return Object.hasOwn(PARAM_ALIASES, key) ? PARAM_ALIASES[key]! : null;
}

/** Writes the picks into an existing query string, keeping UTM and other params. */
export function withPairParams(
  search: string,
  a: IngredientId | null,
  b: IngredientId | null,
): string {
  const params = new URLSearchParams(search);
  for (const [key, value] of [["a", a], ["b", b]] as const) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function pairRule(a: IngredientId, b: IngredientId): PairRule {
  const [first, second] = sortPair(a, b);
  return (PAIR_RULES as Record<string, PairRule>)[`${first}+${second}`]!;
}

function sortPair(a: IngredientId, b: IngredientId): [IngredientId, IngredientId] {
  return INGREDIENT_IDS.indexOf(a) <= INGREDIENT_IDS.indexOf(b) ? [a, b] : [b, a];
}

/** Higher goes on earlier in the day when a pair is split. */
const MORNING_RANK: Record<IngredientId, number> = {
  spf: 100,
  "vitamin-c": 90,
  bpo: 80,
  azelaic: 70,
  niacinamide: 60,
  b5: 55,
  peptide: 50,
  bha: 30,
  aha: 20,
  retinol: 10,
};

/** Lower goes on the skin first when two items share a routine. */
const LAYER_RANK: Record<IngredientId, number> = {
  aha: 1,
  bha: 2,
  "vitamin-c": 3,
  niacinamide: 4,
  peptide: 5,
  bpo: 6,
  azelaic: 7,
  retinol: 8,
  b5: 9,
  spf: 10,
};

const ACTIVES: readonly IngredientId[] = ["bha", "aha", "retinol", "vitamin-c", "bpo", "azelaic"];
const NIGHT_ONLY: readonly IngredientId[] = ["retinol", "aha"];

export type OrderBlock = { label: string; steps: string[] };

const STEP = {
  vi: {
    cleanse: "Rửa mặt dịu nhẹ, lau khô",
    moisturize: "Kem dưỡng ẩm",
    spf: "Kem chống nắng đủ lượng",
    morning: "Buổi sáng",
    evening: "Buổi tối",
    everyMorning: "Mỗi sáng",
    either: "Cùng một buổi (sáng hoặc tối)",
    spfIfMorning: "Nếu là buổi sáng: thêm kem chống nắng",
    night1: "Tối thứ nhất",
    night2: "Tối thứ hai",
    rest: "Tối thứ ba (nghỉ)",
    restStep: "Chỉ rửa mặt và dưỡng ẩm phục hồi",
    oneOnly: "Chỉ chọn một sản phẩm",
    anyRoutine: "Trong routine",
  },
  en: {
    cleanse: "Gentle cleanse, pat dry",
    moisturize: "Moisturizer",
    spf: "Sunscreen, enough of it",
    morning: "Morning",
    evening: "Evening",
    everyMorning: "Every morning",
    either: "Same routine (morning or night)",
    spfIfMorning: "In the morning: finish with sunscreen",
    night1: "Night one",
    night2: "Night two",
    rest: "Night three (rest)",
    restStep: "Cleanse and repair moisturizer only",
    oneOnly: "Keep just one product",
    anyRoutine: "In your routine",
  },
} as const;

function routine(items: IngredientId[], locale: ToolLocale, morning: boolean): string[] {
  const step = STEP[locale];
  const layered = [...items].sort((x, y) => LAYER_RANK[x] - LAYER_RANK[y]);
  const steps: string[] = [step.cleanse];
  steps.push(...layered.filter((id) => id !== "spf").map((id) => ingredientCopy(id, locale).step));
  if (!items.includes("b5")) steps.push(step.moisturize);
  if (morning) steps.push(step.spf);
  return steps;
}

function buildOrder(
  a: IngredientId,
  b: IngredientId,
  level: CompatibilityLevel,
  locale: ToolLocale,
): OrderBlock[] {
  const step = STEP[locale];
  const same = a === b;

  if (same) {
    if (a === "spf") {
      return [{ label: step.morning, steps: routine(["spf"], locale, true) }];
    }
    const night = NIGHT_ONLY.includes(a);
    const blocks: OrderBlock[] = [
      {
        label: `${step.oneOnly} — ${night ? step.evening : step.anyRoutine}`,
        steps: routine([a], locale, false),
      },
    ];
    if (ACTIVES.includes(a)) blocks.push({ label: step.everyMorning, steps: [step.spf] });
    return blocks;
  }

  if (level === "split") {
    const [am, pm] = MORNING_RANK[a] >= MORNING_RANK[b] ? [a, b] : [b, a];
    return [
      { label: step.morning, steps: routine([am], locale, true) },
      { label: step.evening, steps: routine([pm], locale, false) },
    ];
  }

  if (level === "alternate" || level === "avoid") {
    return [
      { label: step.night1, steps: routine([a], locale, false) },
      { label: step.night2, steps: routine([b], locale, false) },
      { label: step.rest, steps: [step.restStep] },
      { label: step.everyMorning, steps: [step.spf] },
    ];
  }

  if (a === "spf" || b === "spf") {
    return [{ label: step.morning, steps: routine([a, b], locale, true) }];
  }
  if (NIGHT_ONLY.includes(a) || NIGHT_ONLY.includes(b)) {
    return [
      { label: step.evening, steps: routine([a, b], locale, false) },
      { label: step.everyMorning, steps: [step.spf] },
    ];
  }
  return [{ label: step.either, steps: [...routine([a, b], locale, false), step.spfIfMorning] }];
}

/** Pair-specific "who should not use this" lines. The doctor note is separate. */
function buildCautions(ids: IngredientId[], locale: ToolLocale): string[] {
  const has = (id: IngredientId) => ids.includes(id);
  const vi = locale === "vi";
  const lines: string[] = [];
  if (has("retinol")) {
    lines.push(
      vi
        ? "Đang mang thai, cho con bú hoặc chuẩn bị có thai: không dùng Retinol / Adapalene."
        : "Pregnant, breastfeeding or planning to be: do not use retinol or adapalene.",
    );
  }
  if (has("bha")) {
    lines.push(
      vi
        ? "Từng dị ứng aspirin hoặc salicylate: tránh BHA. Đang mang thai hoặc cho con bú: hỏi bác sĩ trước khi dùng BHA."
        : "Allergic to aspirin or salicylates: skip BHA. Pregnant or breastfeeding: ask a clinician before using BHA.",
    );
  }
  if (has("aha")) {
    lines.push(
      vi
        ? "Da đang cháy nắng, vừa peel, laser hoặc lăn kim: chờ da lành rồi mới dùng AHA."
        : "Sunburnt, or fresh from a peel, laser or microneedling: wait until skin has healed before AHA.",
    );
  }
  if (has("bpo")) {
    lines.push(
      vi
        ? "Từng sưng, ngứa hoặc nổi mẩn vì Benzoyl Peroxide: không dùng lại."
        : "Ever had swelling, itching or a rash from benzoyl peroxide: do not use it again.",
    );
  }

  const actives = ids.filter((id) => ACTIVES.includes(id));
  if (actives.length > 0) {
    const names = actives.map((id) => ingredientCopy(id, locale).name).join(vi ? " và " : " and ");
    lines.push(
      vi
        ? `Da đang đỏ rát, bong tróc; chàm hoặc viêm da cơ địa đang bùng phát; có vết thương hở; hoặc đang dùng thuốc bôi kê toa: chưa nên dùng ${names}.`
        : `Red, stinging or peeling skin, an eczema or atopic flare, open wounds, or a prescription cream in use: hold off on ${names}.`,
    );
  }

  if (lines.length === 0) {
    lines.push(
      vi
        ? "Cặp này không có nhóm phải tránh riêng. Từng dị ứng thành phần nào trong sản phẩm thì không dùng."
        : "No group needs to avoid this pair in particular. Skip anything containing an ingredient you have reacted to.",
    );
  }
  return lines;
}

export function doctorNote(locale: string): string {
  return toolLocale(locale) === "vi"
    ? "Nếu đang điều trị bệnh da liễu, bạn nên hỏi bác sĩ trước khi kết hợp."
    : "If you are being treated for a skin condition, ask your doctor before combining these.";
}

/** One line, only for strong or sun-sensitizing actives. */
function weatherLine(ids: IngredientId[], locale: ToolLocale): string | null {
  const has = (id: IngredientId) => ids.includes(id);
  if (has("retinol") || has("aha")) {
    return locale === "vi"
      ? "Trời hanh khô hay ngồi máy lạnh: giảm tần suất, dưỡng ẩm phục hồi thêm; nắng gắt: sáng bắt buộc bôi đủ kem chống nắng."
      : "Dry season or all-day air-con: use less often and add repair moisturizer; strong sun: full sunscreen every morning is a must.";
  }
  if (has("bha") || has("bpo")) {
    return locale === "vi"
      ? "Trời hanh khô hay ngồi máy lạnh nhiều: giãn tần suất và dưỡng ẩm kỹ; ra nắng nhớ bôi đủ kem chống nắng."
      : "Dry season or heavy air-con: space it out and moisturize well; wear enough sunscreen outdoors.";
  }
  return null;
}

function buildTips(ids: IngredientId[], locale: ToolLocale): string[] {
  const has = (id: IngredientId) => ids.includes(id);
  const vi = locale === "vi";
  const tips: string[] = [];
  if (ids.some((id) => ACTIVES.includes(id))) {
    tips.push(
      vi
        ? "Bắt đầu 2–3 tối mỗi tuần, da êm vài tuần mới tăng."
        : "Start two or three nights a week and increase only after a few calm weeks.",
      vi
        ? "Khóa ẩm bằng B5, HA hoặc Ceramide sau hoạt chất."
        : "Seal actives in with B5, HA or ceramides.",
    );
  } else {
    tips.push(
      vi
        ? "Sản phẩm mới: thử trên vùng nhỏ ở quai hàm 2–3 ngày trước."
        : "New product: patch-test a small spot on the jaw for two or three days.",
    );
  }
  tips.push(
    vi
      ? "Chống nắng kỹ ban ngày, nhất là khi đi xe máy."
      : "Protect skin well by day, especially on a motorbike.",
  );
  if (has("retinol")) {
    tips.push(
      vi
        ? "Adapalene là thuốc: hỏi dược sĩ hoặc bác sĩ cách dùng."
        : "Adapalene is a medicine: ask a pharmacist or doctor how to use it.",
    );
  }
  if (has("vitamin-c")) {
    tips.push(
      vi
        ? "Vitamin C đã ngả vàng nâu là đã oxy hóa, nên bỏ."
        : "Vitamin C that has turned brown has oxidized; throw it out.",
    );
  }
  if (has("bpo")) {
    tips.push(
      vi
        ? "Benzoyl Peroxide làm bạc màu khăn và áo gối."
        : "Benzoyl peroxide bleaches towels and pillowcases.",
    );
  }
  if (has("spf")) {
    tips.push(
      vi ? "Ở ngoài nắng lâu thì bôi lại sau 2–3 giờ." : "Outdoors for long, reapply every two or three hours.",
    );
  }
  tips.push(
    vi
      ? "Ngưng nếu châm chích, đỏ kéo dài; sưng hoặc nổi mụn nước thì đi khám."
      : "Stop if stinging or redness lingers; see a doctor for swelling or blisters.",
  );
  return tips;
}

export type CompatibilityResult = {
  level: CompatibilityLevel;
  label: string;
  summary: string;
  same: boolean;
  why: string;
  order: OrderBlock[];
  cautions: string[];
  doctorNote: string;
  weather: string | null;
  tips: string[];
};

/** Same answer for (a, b) and (b, a). */
export function checkCompatibility(
  a: IngredientId,
  b: IngredientId,
  locale: string,
): CompatibilityResult {
  const loc = toolLocale(locale);
  const [first, second] = sortPair(a, b);
  const same = first === second;
  const rule = pairRule(first, second);
  const copy = compatibilityToolCopy(loc);
  const ids = same ? [first] : [first, second];
  const level = copy.levels[rule.level];

  return {
    level: rule.level,
    label: same && rule.level === "ok" ? copy.redundantLabel : level.label,
    summary: same && rule.level === "ok" ? copy.sameNote : level.summary,
    same,
    why: rule[loc],
    order: buildOrder(first, second, rule.level, loc),
    cautions: buildCautions(ids, loc),
    doctorNote: doctorNote(loc),
    weather: weatherLine(ids, loc),
    tips: buildTips(ids, loc),
  };
}
