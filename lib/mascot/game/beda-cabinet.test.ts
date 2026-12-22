import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildCreateWardrobeBody,
  buildStatusPatchBody,
  emptyBedaCabinetAddDraft,
  normalizeWardrobeUsageStatus,
  shouldShowCabinetListAfterLoad,
  validateBedaCabinetAddDraft,
} from "@/lib/mascot/game/beda-cabinet";
import type { WardrobeProductDTO } from "@/lib/types/wardrobe";

const product: WardrobeProductDTO = {
  id: "p1",
  user_id: "u",
  name: "Serum A",
  brand: "Brand",
  category: "serum",
  notes: "Ghi chú",
  opened_at: "2026-01-10",
  usage_status: "active",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

describe("beda-cabinet", () => {
  it("normalizes usage status and validates add drafts", () => {
    assert.equal(normalizeWardrobeUsageStatus(undefined), "active");
    assert.equal(normalizeWardrobeUsageStatus("stopped"), "stopped");
    assert.equal(normalizeWardrobeUsageStatus("unknown"), "active");
    assert.deepEqual(validateBedaCabinetAddDraft(emptyBedaCabinetAddDraft()), {
      ok: false,
      reason: "name",
    });
    const draft = { ...emptyBedaCabinetAddDraft(), name: "Kem", brand: "Hãng" };
    assert.deepEqual(validateBedaCabinetAddDraft(draft), { ok: true });
  });

  it("builds create and status patch bodies for wardrobe API", () => {
    const draft = { ...emptyBedaCabinetAddDraft(), name: " SPF ", brand: "X", category: "spf", notes: "" };
    assert.deepEqual(buildCreateWardrobeBody(draft), {
      name: "SPF",
      brand: "X",
      category: "spf",
      notes: undefined,
      usage_status: "active",
    });
    assert.deepEqual(buildStatusPatchBody(product, "empty"), {
      name: "Serum A",
      brand: "Brand",
      category: "serum",
      notes: "Ghi chú",
      opened_at: "2026-01-10",
      usage_status: "empty",
    });
  });

  it("keeps load error from showing an empty cabinet", () => {
    assert.equal(shouldShowCabinetListAfterLoad({ loadError: true }), false);
    assert.equal(shouldShowCabinetListAfterLoad({ loadError: false }), true);
  });
});