import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { wardrobeQueryKey } from "@/lib/api/wardrobe";
import { usageQueryKey } from "@/lib/api/usage";

describe("wardrobe query keys", () => {
  it("uses stable keys consumed by cabinet invalidation", () => {
    assert.deepEqual(wardrobeQueryKey, ["wardrobe"]);
    assert.ok(usageQueryKey.length > 0);
  });
});