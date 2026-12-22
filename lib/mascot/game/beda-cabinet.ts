import type { WardrobeProductDTO } from "@/lib/types/wardrobe";

export type BedaCabinetAddDraft = {
  name: string;
  brand: string;
  category: string;
  notes: string;
};

export function emptyBedaCabinetAddDraft(): BedaCabinetAddDraft {
  return { name: "", brand: "", category: "", notes: "" };
}

export function validateBedaCabinetAddDraft(
  draft: BedaCabinetAddDraft,
): { ok: true } | { ok: false; reason: "name" } {
  if (!draft.name.trim()) return { ok: false, reason: "name" };
  return { ok: true };
}

export function buildCreateWardrobeBody(draft: BedaCabinetAddDraft) {
  return {
    name: draft.name.trim(),
    brand: draft.brand.trim() || undefined,
    category: draft.category.trim() || undefined,
    notes: draft.notes.trim() || undefined,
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
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "dev-c2",
    user_id: "dev",
    name: "Kem chống nắng SPF50",
    brand: "Skin Aqua",
    category: "spf",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
  {
    id: "dev-c3",
    user_id: "dev",
    name: "Serum dịu",
    brand: "La Roche-Posay",
    category: "serum",
    notes: "Tạm ngưng sau khi da kích ứng",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  },
];