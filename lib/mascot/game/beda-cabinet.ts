import type { WardrobeProductDTO, WardrobeUsageStatus } from "@/lib/types/wardrobe";
import { WARDROBE_USAGE_STATUSES } from "@/lib/types/wardrobe";

export type BedaCabinetAddDraft = {
  name: string;
  brand: string;
  category: string;
  notes: string;
};

export function emptyBedaCabinetAddDraft(): BedaCabinetAddDraft {
  return { name: "", brand: "", category: "", notes: "" };
}

export function normalizeWardrobeUsageStatus(raw: unknown): WardrobeUsageStatus {
  if (typeof raw === "string" && (WARDROBE_USAGE_STATUSES as readonly string[]).includes(raw)) {
    return raw as WardrobeUsageStatus;
  }
  return "active";
}

export function productUsageStatus(product: WardrobeProductDTO): WardrobeUsageStatus {
  return normalizeWardrobeUsageStatus(product.usage_status);
}

export function validateBedaCabinetAddDraft(draft: BedaCabinetAddDraft): { ok: true } | { ok: false; reason: "name" | "brand" } {
  if (!draft.name.trim()) return { ok: false, reason: "name" };
  if (!draft.brand.trim()) return { ok: false, reason: "brand" };
  return { ok: true };
}

export function buildCreateWardrobeBody(draft: BedaCabinetAddDraft) {
  return {
    name: draft.name.trim(),
    brand: draft.brand.trim(),
    category: draft.category.trim() || undefined,
    notes: draft.notes.trim() || undefined,
    usage_status: "active" as const,
  };
}

export function buildStatusPatchBody(product: WardrobeProductDTO, usage_status: WardrobeUsageStatus) {
  return {
    name: product.name,
    brand: product.brand?.trim() || undefined,
    category: product.category?.trim() || undefined,
    notes: product.notes?.trim() || undefined,
    opened_at: product.opened_at ?? "",
    usage_status,
  };
}

/** Never show the empty invite when the wardrobe query failed. */
export function shouldShowCabinetListAfterLoad(opts: { loadError: boolean }): boolean {
  return !opts.loadError;
}

export const MOCK_CABINET_PRODUCTS: WardrobeProductDTO[] = [
  {
    id: "dev-c1",
    user_id: "dev",
    name: "Sữa rửa mặt gel dịu",
    brand: "CeraVe",
    category: "cleanser",
    usage_status: "active",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "dev-c2",
    user_id: "dev",
    name: "Kem chống nắng SPF50",
    brand: "Skin Aqua",
    category: "spf",
    usage_status: "empty",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "dev-c3",
    user_id: "dev",
    name: "Serum dịu",
    brand: "La Roche-Posay",
    category: "serum",
    usage_status: "stopped",
    notes: "Tạm ngưng sau khi da kích ứng",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];