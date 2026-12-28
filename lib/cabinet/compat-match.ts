/**
 * Maps a saved cabinet product to the free 10×10 matrix, so two bottles the app
 * can read are answered with no AI call. Pure.
 *
 * A bottle maps only when one active decides the answer. Anything doubtful
 * (two actives, an ingredient the table lacks, nothing readable) returns null
 * and the pair goes to the AI check instead.
 */

import { parseWardrobeProductInsight } from "@/lib/cabinet/product-insight";
import { AI_TEXT_MAX } from "@/lib/tools/compatibility/ai";
import type { IngredientId } from "@/lib/tools/compatibility/pairs";
import type { WardrobeProductDTO } from "@/lib/types/wardrobe";

export type CabinetMatchMiss = "none" | "multiple" | "unsupported";

export type CabinetActiveMatch = { id: IngredientId } | { id: null; reason: CabinetMatchMiss };

export type CabinetMatchInput = Pick<WardrobeProductDTO, "name" | "brand" | "category" | "notes" | "insight">;

type Active = Exclude<IngredientId, "spf">;

/** Matched on lower-case text with Vietnamese marks removed. */
const ACTIVE_PATTERNS: Record<Active, RegExp> = {
  bha: /\b(?:bha|salicylic|betaine salicylate)\b/,
  aha: /\b(?:aha|glycolic|lactic|mandelic|alpha[\s-]?hydroxy)\b/,
  retinol:
    /\b(?:retinol|retinal|retinaldehyde|retinoids?|retinyl|retinoate|(?:iso)?tretinoin|retin-a|adapalene?|differin|klenzit|tazarotene|trifarotene)\b/,
  "vitamin-c": /\b(?:vitamin[\s-]*c|vit[\s.-]*c|ascorbic|ascorbyl|melano cc)\b/,
  niacinamide: /\b(?:niacinamide?|niacin|vitamin[\s-]*b3)\b/,
  bpo: /\b(?:bpo|benzoyl|benzac|panoxyl)\b/,
  azelaic: /\b(?:azelaic|azeloyl|azelate)\b/,
  b5: /\b(?:b5|panthenol|hyaluron\w*|ceramides?|(?:kem|duong|serum) phuc hoi)\b/,
  peptide: /\b(?:peptides?|peptit|matrixyl|argireline|ghk-?cu)\b/,
};

/** Only the upper-case abbreviation: unaccented «hạ», «hà» must not read as hyaluronic acid. */
const HA_ABBREVIATION = /(?<![\p{L}\p{N}])HA(?![\p{L}\p{N}])/u;

/** Two of these in one formula can change the verdict, so the table cannot answer. */
const STRONG: readonly Active[] = ["bha", "aha", "retinol", "vitamin-c", "bpo", "azelaic"];

const OUTSIDE_TABLE =
  /\b(?:hydroquinone|tranexamic|arbutin|kojic|bakuchiol|pha|gluconolactone|lactobionic|sulfur|sulphur|luu huynh|urea|clindamycin|erythromycin|metronidazole|ketoconazole|hydrocortisone|betamethasone|clobetasol|corticoids?|steroid)\b/;

/** An exfoliant whose acid is not named. */
const UNNAMED_EXFOLIANT = /\b(?:peel(?:ing)?|scrub|exfoliat\w*|tay (?:da|te bao) chet)\b/;

const SUNSCREEN = /\b(?:spf\s*\d*|sun\s?screen|sunblock|sun (?:cream|gel|milk|fluid|essence)|chong nang)\b/;
/** These mention sunscreen without being one. */
const NOT_SUNSCREEN = /\b(?:tay trang|rua mat|cleans\w*|micellar|after[\s-]?sun|sau (?:khi )?(?:di )?nang)\b/;

/** A note clause that talks about another product or about what to leave out. */
const NOTE_ADVICE =
  /\b(?:khong|ko|non|no|not|don't|dont|without|free|avoid|never|tranh|ngung|xen ke|cach ngay|dung cung|dung chung|ket hop|voi|truoc|sau|thay|doi|het|before|after|alternate|instead|with|like|alternative)\b/;

function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/gi, "d")
    .toLowerCase();
}

/** Drops «retinol-free», «không chứa BHA», «giống retinol» before matching. */
function withoutNegations(text: string): string {
  return fold(text.normalize("NFC").replace(/(?:như|giống|thay thế)\s+(?:cho\s+)?\S+/giu, " "))
    .replace(/\b(?:khong|ko|non|no|without|free of)\b[\s-]+(?:(?:chua|co)\s+)?[a-z0-9]+(?:\s+(?:acid|c)\b)?/g, " ")
    .replace(/[a-z0-9]+(?:\s+(?:acid|c))?[\s-]+(?:free|alternative|like)\b/g, " ");
}

function usableNotes(notes: string): string {
  return notes
    .normalize("NFC")
    .split(/[.;,!?\n•|]+/)
    .filter((clause) => !NOTE_ADVICE.test(fold(clause)) && !/đừng/iu.test(clause))
    .join(", ");
}

export function matchCabinetActive(product: CabinetMatchInput): CabinetActiveMatch {
  const title = `${product.name} ${product.brand ?? ""}`;
  const insightActives = parseWardrobeProductInsight(product.insight)?.actives ?? [];
  const sources = [title, usableNotes(product.notes ?? ""), insightActives.map((item) => item.name).join(", ")];
  const text = sources.map(withoutNegations).join(" | ");

  const found = new Set<Active>(
    (Object.keys(ACTIVE_PATTERNS) as Active[]).filter((id) => ACTIVE_PATTERNS[id].test(text)),
  );
  if (sources.some((source) => HA_ABBREVIATION.test(source))) found.add("b5");

  const name = withoutNegations(title);
  const sunscreen =
    product.category !== "cleanser" &&
    !NOT_SUNSCREEN.test(name) &&
    (product.category === "spf" || SUNSCREEN.test(name));

  const strong = STRONG.filter((id) => found.has(id));
  if (OUTSIDE_TABLE.test(text)) return { id: null, reason: "unsupported" };
  if (strong.length > 1) return { id: null, reason: "multiple" };
  if (sunscreen) return strong.length ? { id: null, reason: "multiple" } : { id: "spf" };
  // Niacinamide and B5 are «ok» with all ten, so they never change a strong active's verdict.
  // Peptide does, so it counts as a second active.
  if (strong.length === 1) {
    return found.has("peptide") ? { id: null, reason: "multiple" } : { id: strong[0]! };
  }
  if (UNNAMED_EXFOLIANT.test(name)) return { id: null, reason: "unsupported" };
  const mild = (["peptide", "niacinamide", "b5"] as const).find((id) => found.has(id));
  return mild ? { id: mild } : { id: null, reason: "none" };
}

export type CabinetCheckPlan =
  | { mode: "matrix"; a: IngredientId; b: IngredientId }
  | { mode: "ai" };

/** Both bottles read cleanly → the free table. Otherwise the AI check. */
export function planCabinetCheck(first: CabinetMatchInput, second: CabinetMatchInput): CabinetCheckPlan {
  const a = matchCabinetActive(first).id;
  const b = matchCabinetActive(second).id;
  return a && b ? { mode: "matrix", a, b } : { mode: "ai" };
}

/** The product name as the AI endpoint takes it: at most `AI_TEXT_MAX` characters. */
export function aiBottleText(product: Pick<WardrobeProductDTO, "name">): string {
  return [...product.name.trim()].slice(0, AI_TEXT_MAX).join("").trim();
}
