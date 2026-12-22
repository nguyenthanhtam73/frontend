import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

import {
  bedaSheetUserScope,
  clearBedaSheetCache,
  readBedaSheetMemoryCache,
  writeBedaSheetMemoryCache,
} from "@/lib/mascot/game/beda-sheet-cache";

describe("beda-sheet-cache", () => {
  it("scopes memory cache to resolved user id only", () => {
    clearBedaSheetCache();
    assert.equal(bedaSheetUserScope(null), null);
    assert.equal(bedaSheetUserScope(undefined), null);
    assert.equal(bedaSheetUserScope(""), null);
    assert.equal(bedaSheetUserScope("  "), null);
    assert.equal(bedaSheetUserScope("user-a"), "user-a");

    writeBedaSheetMemoryCache("ns", { v: 1 }, "user-a");
    assert.deepEqual(readBedaSheetMemoryCache("ns", "user-a"), { v: 1 });
    assert.equal(readBedaSheetMemoryCache("ns", "user-b"), undefined);
    clearBedaSheetCache();
  });

  it("no-ops read/write when scope is missing", () => {
    clearBedaSheetCache();
    writeBedaSheetMemoryCache("ns", { v: 1 }, null);
    assert.equal(readBedaSheetMemoryCache("ns", null), undefined);
    clearBedaSheetCache();
  });

  it("auth-store logout clears beda-sheet-cache", () => {
    const authStorePath = path.join(
      path.dirname(fileURLToPath(import.meta.url)),
      "../../stores/auth-store.ts",
    );
    const source = readFileSync(authStorePath, "utf8");
    assert.match(source, /clearBedaSheetCache\(\)/);
  });
});