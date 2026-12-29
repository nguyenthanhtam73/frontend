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
  { label: "Vit C + Niacinamide", a: "vitamin-c", b: "niacinamide" },
  { label: "AHA + BHA", a: "aha", b: "bha" },
  { label: "Retinol + Vit C", a: "retinol", b: "vitamin-c" },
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

export type RoutineTime = "am" | "pm" | "any";

export type OrderBlock = { label: string; time: RoutineTime; steps: string[] };

const STEP = {
  vi: {
    cleanse: "Rửa mặt",
    moisturize: "Kem ẩm",
    spf: "Chống nắng",
    morning: "Sáng",
    evening: "Tối",
    everyMorning: "Sáng",
    either: "Sáng / tối",
    spfIfMorning: "Chống nắng (nếu sáng)",
    night1: "Tối 1",
    night2: "Tối 2",
    rest: "Tối nghỉ",
    restStep: "Kem phục hồi",
    oneOnly: "Chỉ 1 lọ",
  },
  en: {
    cleanse: "Cleanse",
    moisturize: "Moisturizer",
    spf: "Sunscreen",
    morning: "AM",
    evening: "PM",
    everyMorning: "AM",
    either: "AM / PM",
    spfIfMorning: "Sunscreen (if AM)",
    night1: "Night 1",
    night2: "Night 2",
    rest: "Rest night",
    restStep: "Repair cream",
    oneOnly: "Keep 1",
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
      return [{ label: step.morning, time: "am", steps: routine(["spf"], locale, true) }];
    }
    const night = NIGHT_ONLY.includes(a);
    const blocks: OrderBlock[] = [
      { label: step.oneOnly, time: night ? "pm" : "any", steps: routine([a], locale, false) },
    ];
    if (ACTIVES.includes(a)) blocks.push({ label: step.everyMorning, time: "am", steps: [step.spf] });
    return blocks;
  }

  if (level === "split") {
    const [am, pm] = MORNING_RANK[a] >= MORNING_RANK[b] ? [a, b] : [b, a];
    return [
      { label: step.morning, time: "am", steps: routine([am], locale, true) },
      { label: step.evening, time: "pm", steps: routine([pm], locale, false) },
    ];
  }

  if (level === "alternate" || level === "avoid") {
    return [
      { label: step.night1, time: "pm", steps: routine([a], locale, false) },
      { label: step.night2, time: "pm", steps: routine([b], locale, false) },
      { label: step.rest, time: "pm", steps: [step.cleanse, step.restStep] },
      { label: step.everyMorning, time: "am", steps: [step.spf] },
    ];
  }

  if (a === "spf" || b === "spf") {
    return [{ label: step.morning, time: "am", steps: routine([a, b], locale, true) }];
  }
  if (NIGHT_ONLY.includes(a) || NIGHT_ONLY.includes(b)) {
    return [
      { label: step.evening, time: "pm", steps: routine([a, b], locale, false) },
      { label: step.everyMorning, time: "am", steps: [step.spf] },
    ];
  }
  return [{ label: step.either, time: "any", steps: [...routine([a, b], locale, false), step.spfIfMorning] }];
}

/** `avoid` reads «Không dùng», `doctor` reads «Hỏi bác sĩ». */
export type CautionSeverity = "avoid" | "doctor";

export type CautionIcon =
  | "pregnancy"
  | "allergy"
  | "sunburn"
  | "procedure"
  | "irritated"
  | "eczema"
  | "wound"
  | "prescription"
  | "treatment";

export type CautionRow = {
  icon: CautionIcon;
  group: string;
  severity: CautionSeverity;
  /** The active the row is about, or the condition attached to it. */
  notes?: string[];
};

/** `tone` colours the box, so «hỏi bác sĩ» never reads as part of the block above it. */
export type CautionSection = { tone: CautionSeverity; title?: string; caption?: string; rows: CautionRow[] };

/** The table answers in labelled rows. An AI answer is free text and gets no severity guessed. */
export type Safety =
  | { kind: "rows"; lead?: string; sections: CautionSection[] }
  | { kind: "text"; lines: string[]; doctor: CautionRow | null; doctorTitle: string };

export type WeatherTile = { condition: "dry" | "sun"; title: string; text: string };

export type TipIcon = "start" | "seal" | "patch" | "retinoid" | "vitamin-c" | "bpo" | "sun" | "stop";

/** An AI tip is free text, so it carries no icon. */
export type Tip = { icon?: TipIcon; text: string };

export function doctorSectionTitle(locale: string): string {
  return toolLocale(locale) === "vi" ? "Hỏi bác sĩ trước" : "Check with a doctor first";
}

export function doctorRow(locale: string): CautionRow {
  return toolLocale(locale) === "vi"
    ? { icon: "treatment", group: "Đang điều trị bệnh da liễu", severity: "doctor", notes: ["Trước khi kết hợp"] }
    : {
        icon: "treatment",
        group: "Being treated for a skin condition",
        severity: "doctor",
        notes: ["Before combining these"],
      };
}

function buildSafety(ids: IngredientId[], locale: ToolLocale): Safety {
  const has = (id: IngredientId) => ids.includes(id);
  const vi = locale === "vi";
  const name = (id: IngredientId) => ingredientCopy(id, locale).name;
  const avoid: CautionRow[] = [];
  const doctor: CautionRow[] = [];
  const add = (icon: CautionIcon, severity: CautionSeverity, group: string, notes?: string[]) =>
    (severity === "avoid" ? avoid : doctor).push({ icon, group, severity, notes });

  // One row for pregnancy: it takes the retinoid's stricter label, and «chuẩn bị có thai» stays retinoid-only.
  if (has("retinol")) {
    add(
      "pregnancy",
      "avoid",
      vi ? "Đang mang thai, cho con bú hoặc chuẩn bị có thai" : "Pregnant, breastfeeding or planning to be",
      has("bha")
        ? vi
          ? [`Không dùng ${name("retinol")}`, "Đang mang thai hoặc cho con bú: hỏi bác sĩ trước khi dùng BHA"]
          : [`Do not use ${name("retinol")}`, "If pregnant or breastfeeding: ask a doctor before using BHA"]
        : [name("retinol")],
    );
  }
  if (has("bha")) {
    add("allergy", "avoid", vi ? "Từng dị ứng aspirin hoặc salicylate" : "Allergic to aspirin or salicylates", [
      name("bha"),
    ]);
    if (!has("retinol")) {
      add("pregnancy", "doctor", vi ? "Đang mang thai hoặc cho con bú" : "Pregnant or breastfeeding", [
        vi ? "Trước khi dùng BHA" : "Before using BHA",
      ]);
    }
  }
  if (has("aha")) {
    const healed = vi ? "Chờ da lành rồi mới dùng AHA" : "Wait until skin has healed before AHA";
    add("sunburn", "avoid", vi ? "Da đang cháy nắng" : "Sunburnt skin", [healed]);
    add("procedure", "avoid", vi ? "Vừa peel, laser hoặc lăn kim" : "Fresh from a peel, laser or microneedling", [healed]);
  }
  if (has("bpo")) {
    add(
      "allergy",
      "avoid",
      vi ? "Từng sưng, ngứa hoặc nổi mẩn vì Benzoyl Peroxide" : "Ever had swelling, itching or a rash from benzoyl peroxide",
    );
  }

  const sections: CautionSection[] = [];
  if (avoid.length > 0) sections.push({ tone: "avoid", title: vi ? "Theo hoạt chất" : "By active", rows: avoid });

  const actives = ids.filter((id) => ACTIVES.includes(id));
  if (actives.length > 0) {
    const names = actives.map(name).join(vi ? " và " : " and ");
    const row = (icon: CautionIcon, group: string): CautionRow => ({ icon, group, severity: "avoid" });
    sections.push({
      tone: "avoid",
      title: vi ? "Tạm ngưng" : "Pause for now",
      caption: vi ? `Chưa nên dùng ${names} khi:` : `Hold off on ${names} with any of these:`,
      rows: [
        row("irritated", vi ? "Da đang đỏ rát, bong tróc" : "Red, stinging or peeling skin"),
        row("eczema", vi ? "Chàm hoặc viêm da cơ địa đang bùng phát" : "An eczema or atopic flare"),
        row("wound", vi ? "Có vết thương hở" : "Open wounds"),
        row("prescription", vi ? "Đang dùng thuốc bôi kê toa" : "A prescription cream in use"),
      ],
    });
  }

  let lead: string | undefined;
  if (sections.length === 0) {
    lead = vi ? "Cặp này không có nhóm phải tránh riêng." : "No group needs to avoid this pair in particular.";
    sections.push({
      tone: "avoid",
      rows: [
        {
          icon: "allergy",
          severity: "avoid",
          group: vi ? "Từng dị ứng thành phần nào trong sản phẩm" : "Ever reacted to an ingredient in the product",
        },
      ],
    });
  }

  sections.push({ tone: "doctor", title: doctorSectionTitle(locale), rows: [...doctor, doctorRow(locale)] });
  return { kind: "rows", lead, sections };
}

/** Only for strong or sun-sensitizing actives. */
function weatherTiles(ids: IngredientId[], locale: ToolLocale): WeatherTile[] | null {
  const has = (id: IngredientId) => ids.includes(id);
  const vi = locale === "vi";
  const tiles = (dryTitle: string, dry: string, sunTitle: string, sun: string): WeatherTile[] => [
    { condition: "dry", title: dryTitle, text: dry },
    { condition: "sun", title: sunTitle, text: sun },
  ];
  if (has("retinol") || has("aha")) {
    return vi
      ? tiles(
          "Hanh khô, máy lạnh",
          "Giảm tần suất, dưỡng ẩm phục hồi thêm",
          "Nắng gắt",
          "Bắt buộc bôi đủ kem chống nắng, nhất là khi đi xe máy",
        )
      : tiles(
          "Dry season, all-day air-con",
          "Use less often, add repair moisturizer",
          "Strong sun",
          "Full sunscreen is a must, especially on a motorbike",
        );
  }
  if (has("bha") || has("bpo")) {
    return vi
      ? tiles(
          "Hanh khô, máy lạnh nhiều",
          "Giãn tần suất, dưỡng ẩm kỹ",
          "Ra nắng",
          "Nhớ bôi đủ kem chống nắng, nhất là khi đi xe máy",
        )
      : tiles(
          "Dry season, heavy air-con",
          "Space it out, moisturize well",
          "Outdoors",
          "Wear enough sunscreen, especially on a motorbike",
        );
  }
  return null;
}

/** Daily sunscreen is said on every pair; the sun tile only adds what a harsh day changes. */
function sunscreenTip(ids: IngredientId[], locale: ToolLocale, hasSunTile: boolean): string {
  const vi = locale === "vi";
  const daily =
    ids.includes("retinol") || ids.includes("aha")
      ? vi
        ? "Chống nắng mỗi ngày là bắt buộc"
        : "Sunscreen every day is a must"
      : hasSunTile
        ? vi
          ? "Chống nắng mỗi ngày"
          : "Sunscreen every day"
        : vi
          ? "Chống nắng kỹ mỗi ngày, nhất là khi đi xe máy"
          : "Sunscreen every day, especially on a motorbike";
  if (!ids.includes("spf")) return `${daily}.`;
  return vi
    ? `${daily}; ở ngoài nắng lâu thì bôi lại sau 2–3 giờ.`
    : `${daily}; outdoors for long, reapply every two or three hours.`;
}

function buildTips(ids: IngredientId[], locale: ToolLocale, hasSunTile: boolean): Tip[] {
  const has = (id: IngredientId) => ids.includes(id);
  const vi = locale === "vi";
  const tips: Tip[] = [];
  const add = (icon: TipIcon, viTip: string, enTip: string) => tips.push({ icon, text: vi ? viTip : enTip });

  if (ids.some((id) => ACTIVES.includes(id))) {
    add(
      "start",
      "Bắt đầu 2–3 tối/tuần, da êm vài tuần rồi mới tăng.",
      "Start 2–3 nights a week; increase only after a few calm weeks.",
    );
    add("seal", "Khóa ẩm bằng B5, HA hoặc Ceramide sau hoạt chất.", "Seal actives in with B5, HA or ceramides.");
  } else {
    add(
      "patch",
      "Sản phẩm mới: thử trên vùng nhỏ ở quai hàm 2–3 ngày trước.",
      "New product: patch-test a small spot on the jaw for two or three days.",
    );
  }
  if (has("retinol")) {
    add(
      "retinoid",
      "Retinoid chỉ bôi lớp mỏng. Adapalene là thuốc: hỏi dược sĩ hoặc bác sĩ cách dùng.",
      "Use a thin layer of retinoid. Adapalene is a medicine: ask a pharmacist or doctor how to use it.",
    );
  }
  if (has("vitamin-c") && has("bpo")) {
    add(
      "vitamin-c",
      "Vitamin C ngả vàng nâu thì bỏ; Benzoyl Peroxide làm bạc màu khăn, áo gối.",
      "Throw out vitamin C that has turned brown; benzoyl peroxide bleaches towels and pillowcases.",
    );
  } else if (has("vitamin-c")) {
    add("vitamin-c", "Vitamin C đã ngả vàng nâu là đã oxy hóa, nên bỏ.", "Vitamin C that has turned brown has oxidized; throw it out.");
  } else if (has("bpo")) {
    add("bpo", "Benzoyl Peroxide làm bạc màu khăn và áo gối.", "Benzoyl peroxide bleaches towels and pillowcases.");
  }
  tips.push({ icon: "sun", text: sunscreenTip(ids, locale, hasSunTile) });
  add(
    "stop",
    "Châm chích, đỏ lâu thì ngưng; sưng hoặc nổi mụn nước thì đi khám.",
    "Stop if stinging or redness lingers; see a doctor for swelling or blisters.",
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
  safety: Safety;
  /** Tiles from the table, or the AI's own sentence. */
  weather: WeatherTile[] | string | null;
  tips: Tip[];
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
  const weather = weatherTiles(ids, loc);

  return {
    level: rule.level,
    label: same && rule.level === "ok" ? copy.redundantLabel : level.label,
    summary: rule.short[loc],
    same,
    why: rule[loc],
    order: buildOrder(first, second, rule.level, loc),
    safety: buildSafety(ids, loc),
    weather,
    tips: buildTips(ids, loc, weather !== null),
  };
}
