import { guessWardrobeCategory } from "@/lib/cabinet/guess-category";
import { isWardrobeCategoryId, type WardrobeCategoryId } from "@/lib/cabinet/categories";
import { computeShelfLife } from "@/lib/cabinet/shelf-life";
import type { WardrobeProductDTO, WardrobeUsageTime } from "@/lib/types/wardrobe";

/**
 * Finer than the saved category: picks the icon, the step in the care order and
 * the default tip. Makeup remover, exfoliant and spot care have no category of
 * their own, so they are read from the product name.
 */
export type CosmeticKind = WardrobeCategoryId | "remover" | "exfoliant" | "spot";

export const COSMETIC_KINDS: readonly CosmeticKind[] = [
  "remover",
  "cleanser",
  "exfoliant",
  "toner",
  "mask",
  "serum",
  "treatment",
  "spot",
  "moisturizer",
  "spf",
  "other",
];

const REMOVER = /tẩy trang|tay trang|micellar|make-?up remover|cleansing (oil|balm|water)/i;
const FACE_WASH = /sữa rửa mặt|rửa mặt|rua mat|cleanser|face wash/i;
const SPOT = /chấm mụn|cham mun|spot (treatment|gel|cream)|acne (spot|patch)|miếng dán mụn/i;
const EXFOLIANT = /tẩy tế bào chết|tẩy da chết|tay te bao chet|exfoli|peeling|scrub/i;
const ACIDS = /\b(aha|bha|pha)\b/i;

export function resolveCosmeticKind(category: string | undefined, name: string): CosmeticKind {
  const id = category && isWardrobeCategoryId(category) ? category : null;
  const text = name.normalize("NFC");
  const open = !id || id === "other";

  if (id === "spf" || id === "mask") return id;
  if (REMOVER.test(text) && !FACE_WASH.test(text) && (open || id === "cleanser" || id === "toner")) {
    return "remover";
  }
  if (SPOT.test(text) && (open || id === "treatment" || id === "serum")) return "spot";
  if (!FACE_WASH.test(text)) {
    if (EXFOLIANT.test(text) && id !== "moisturizer") return "exfoliant";
    if (ACIDS.test(text) && (open || id === "toner" || id === "treatment")) return "exfoliant";
  }
  return open ? guessWardrobeCategory(text) : id;
}

export type CareStep = {
  /** Position in the care order; null when the label decides. */
  step: 1 | 2 | 3 | 4 | 5 | null;
  /** Orders products inside one time of day. */
  order: number;
};

export const CARE_STEPS: Record<CosmeticKind, CareStep> = {
  remover: { step: 1, order: 10 },
  cleanser: { step: 1, order: 11 },
  exfoliant: { step: 2, order: 20 },
  toner: { step: 2, order: 21 },
  mask: { step: 3, order: 30 },
  serum: { step: 3, order: 31 },
  treatment: { step: 3, order: 32 },
  spot: { step: 3, order: 33 },
  moisturizer: { step: 4, order: 40 },
  spf: { step: 5, order: 50 },
  other: { step: null, order: 60 },
};

const DEFAULT_USAGE_TIME: Record<CosmeticKind, WardrobeUsageTime> = {
  remover: "evening",
  cleanser: "both",
  exfoliant: "evening",
  toner: "both",
  mask: "evening",
  serum: "both",
  treatment: "evening",
  spot: "evening",
  moisturizer: "both",
  spf: "morning",
  other: "both",
};

const NIGHT_ACTIVES = /retino(l|id)|retinal|adapalene|tretinoin/i;
const DAY_ACTIVES = /vitamin ?c\b/i;

export function suggestedUsageTime(kind: CosmeticKind, name: string): WardrobeUsageTime {
  if (kind === "serum" || kind === "treatment") {
    if (NIGHT_ACTIVES.test(name)) return "evening";
    if (DAY_ACTIVES.test(name)) return "morning";
  }
  return DEFAULT_USAGE_TIME[kind];
}

export function isUsageTime(value: unknown): value is WardrobeUsageTime {
  return value === "morning" || value === "evening" || value === "both";
}

/** The saved time of day, or the suggestion for this kind of product. */
export function resolveUsageTime(
  product: Pick<WardrobeProductDTO, "category" | "name" | "usage_time">,
): { time: WardrobeUsageTime; suggested: boolean } {
  if (isUsageTime(product.usage_time)) return { time: product.usage_time, suggested: false };
  const kind = resolveCosmeticKind(product.category, product.name);
  return { time: suggestedUsageTime(kind, product.name), suggested: true };
}

export type ShelfFilter = "all" | "morning" | "evening" | "attention";

export const SHELF_FILTERS: readonly ShelfFilter[] = ["all", "morning", "evening", "attention"];

export type ShelfSummary = { total: number; soon: number; expired: number };

export function summarizeShelf(products: readonly WardrobeProductDTO[], today: string): ShelfSummary {
  const summary = { total: products.length, soon: 0, expired: 0 };
  for (const product of products) {
    const { status } = computeShelfLife(product, today);
    if (status === "soon") summary.soon += 1;
    if (status === "expired") summary.expired += 1;
  }
  return summary;
}

/** Morning and evening views come out in the order the steps are applied. */
export function filterShelf(
  products: readonly WardrobeProductDTO[],
  filter: ShelfFilter,
  today: string,
): WardrobeProductDTO[] {
  if (filter === "all") return [...products];
  if (filter === "attention") {
    return products.filter((product) => {
      const { status } = computeShelfLife(product, today);
      return status === "soon" || status === "expired";
    });
  }
  const order = (product: WardrobeProductDTO) =>
    CARE_STEPS[resolveCosmeticKind(product.category, product.name)].order;
  return products
    .filter((product) => {
      const { time } = resolveUsageTime(product);
      return time === filter || time === "both";
    })
    .sort((a, b) => order(a) - order(b));
}
