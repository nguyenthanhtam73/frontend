import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildCreateWardrobeBody,
  emptyBedaCabinetAddDraft,
  shouldShowCabinetListAfterLoad,
  validateBedaCabinetAddDraft,
} from "@/lib/mascot/game/beda-cabinet";

describe("beda-cabinet", () => {
  it("validates add drafts — name required, brand optional", () => {
    assert.deepEqual(validateBedaCabinetAddDraft(emptyBedaCabinetAddDraft()), {
      ok: false,
      reason: "name",
    });
    const nameOnly = { ...emptyBedaCabinetAddDraft(), name: "Kem dưỡng" };
    assert.deepEqual(validateBedaCabinetAddDraft(nameOnly), { ok: true });
    const withBrand = { ...nameOnly, brand: "Hãng" };
    assert.deepEqual(validateBedaCabinetAddDraft(withBrand), { ok: true });
  });

  it("builds create body for wardrobe POST without invented fields", () => {
    const draft = { ...emptyBedaCabinetAddDraft(), name: " SPF ", brand: "", category: "spf", notes: "ghi chú" };
    assert.deepEqual(buildCreateWardrobeBody(draft), {
      name: "SPF",
      brand: undefined,
      category: "spf",
      notes: "ghi chú",
    });
  });

  it("keeps load error from showing an empty cabinet", () => {
    assert.equal(shouldShowCabinetListAfterLoad({ loadError: true }), false);
    assert.equal(shouldShowCabinetListAfterLoad({ loadError: false }), true);
  });
});