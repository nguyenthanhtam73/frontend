import { isValidPaoMonths, parseCivilDate } from "@/lib/cabinet/shelf-life";
import { isUsageTime } from "@/lib/cabinet/usage-guide";
import type {
  CreateWardrobeProductInput,
  UpdateWardrobeProductInput,
  WardrobeProductDTO,
  WardrobeUsageTime,
} from "@/lib/types/wardrobe";

/** Backend `domain.MaxUsageTipRunes`; counted in code points. */
export const USAGE_TIP_MAX = 500;

export const PAO_CHOICES = [3, 6, 12, 24] as const;

export type ProductDraft = {
  name: string;
  brand: string;
  category: string;
  notes: string;
  openedAt: string;
  paoMonths: number | null;
  expiresAt: string;
  usageTime: WardrobeUsageTime | "";
  usageTip: string;
};

export function emptyProductDraft(): ProductDraft {
  return {
    name: "",
    brand: "",
    category: "",
    notes: "",
    openedAt: "",
    paoMonths: null,
    expiresAt: "",
    usageTime: "",
    usageTip: "",
  };
}

export function draftFromProduct(product: WardrobeProductDTO): ProductDraft {
  return {
    name: product.name ?? "",
    brand: product.brand ?? "",
    category: product.category ?? "",
    notes: product.notes ?? "",
    openedAt: product.opened_at ?? "",
    paoMonths: isValidPaoMonths(product.pao_months) ? product.pao_months : null,
    expiresAt: product.expires_at ?? "",
    usageTime: isUsageTime(product.usage_time) ? product.usage_time : "",
    usageTip: product.usage_tip ?? "",
  };
}

export function usageTipLength(tip: string): number {
  return Array.from(tip).length;
}

/** Keep typing and pasting inside the limit without splitting an emoji. */
export function clampUsageTip(tip: string): string {
  const points = Array.from(tip);
  return points.length > USAGE_TIP_MAX ? points.slice(0, USAGE_TIP_MAX).join("") : tip;
}

export type ProductDraftError =
  | "nameRequired"
  | "openedInvalid"
  | "paoInvalid"
  | "expiresInvalid"
  | "usageTimeInvalid"
  | "usageTipTooLong";

export function validateProductDraft(draft: ProductDraft): ProductDraftError | null {
  if (!draft.name.trim()) return "nameRequired";
  if (draft.openedAt.trim() && !parseCivilDate(draft.openedAt)) return "openedInvalid";
  if (draft.paoMonths !== null && !isValidPaoMonths(draft.paoMonths)) return "paoInvalid";
  if (draft.expiresAt.trim() && !parseCivilDate(draft.expiresAt)) return "expiresInvalid";
  if (draft.usageTime !== "" && !isUsageTime(draft.usageTime)) return "usageTimeInvalid";
  if (usageTipLength(draft.usageTip.trim()) > USAGE_TIP_MAX) return "usageTipTooLong";
  return null;
}

export function buildCreateProductBody(draft: ProductDraft): CreateWardrobeProductInput {
  const openedAt = draft.openedAt.trim();
  const expiresAt = draft.expiresAt.trim();
  const usageTip = draft.usageTip.trim();
  return {
    name: draft.name.trim(),
    brand: draft.brand.trim() || undefined,
    category: draft.category.trim() || undefined,
    notes: draft.notes.trim() || undefined,
    ...(openedAt ? { opened_at: openedAt } : {}),
    ...(draft.paoMonths !== null ? { pao_months: draft.paoMonths } : {}),
    ...(expiresAt ? { expires_at: expiresAt } : {}),
    ...(draft.usageTime ? { usage_time: draft.usageTime } : {}),
    ...(usageTip ? { usage_tip: usageTip } : {}),
  };
}

/**
 * PATCH clears `name`, `brand`, `category`, `notes` and `opened_at` when they
 * are omitted, and keeps the shelf fields unless `0` or `""` is sent.
 */
export function buildUpdateProductBody(draft: ProductDraft): UpdateWardrobeProductInput {
  return {
    name: draft.name.trim(),
    brand: draft.brand.trim() || undefined,
    category: draft.category.trim() || undefined,
    notes: draft.notes.trim() || undefined,
    opened_at: draft.openedAt.trim(),
    pao_months: draft.paoMonths ?? 0,
    expires_at: draft.expiresAt.trim(),
    usage_time: draft.usageTime,
    usage_tip: draft.usageTip.trim(),
  };
}
