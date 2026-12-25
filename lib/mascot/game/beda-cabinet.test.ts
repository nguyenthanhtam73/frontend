import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { vietnamDateKey } from "@/lib/cabinet/local-date";
import { computeShelfLife } from "@/lib/cabinet/shelf-life";
import { MOCK_CABINET_PRODUCTS, shouldShowCabinetListAfterLoad } from "@/lib/mascot/game/beda-cabinet";

describe("beda-cabinet", () => {
  it("keeps the dev-preview shelf showing green, amber and red", () => {
    const today = vietnamDateKey();
    assert.deepEqual(
      MOCK_CABINET_PRODUCTS.map((product) => computeShelfLife(product, today).status),
      ["fresh", "soon", "expired"],
    );
  });

  it("keeps load error from showing an empty cabinet", () => {
    assert.equal(shouldShowCabinetListAfterLoad({ loadError: true }), false);
    assert.equal(shouldShowCabinetListAfterLoad({ loadError: false }), true);
  });
});
