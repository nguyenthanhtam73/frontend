import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { readSpaPosition, spaPositionKey, walkableSpaPoint, writeSpaPosition } from "@/lib/mascot/game/spa-position";
import { SPA_BOUNDS, SPA_TREE, ellipseContains } from "@/lib/mascot/game/walk";

function store(seed: Record<string, string> = {}) {
  const data = new Map(Object.entries(seed));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

const MEMORY = { code: "DA7K2M", userId: "u1" };

describe("spa room position", () => {
  it("saves per room and account", () => {
    const disk = store();
    writeSpaPosition(MEMORY, { x: 0.3, y: 0.7 }, disk);
    assert.deepEqual(readSpaPosition(MEMORY, disk), { x: 0.3, y: 0.7 });
    assert.deepEqual(readSpaPosition({ ...MEMORY, code: "da7k2m" }, disk), { x: 0.3, y: 0.7 });
    assert.equal(readSpaPosition({ ...MEMORY, code: "ZZ9999" }, disk), null);
    assert.equal(readSpaPosition({ ...MEMORY, userId: "u2" }, disk), null);
    assert.equal(spaPositionKey({ code: "DA7K2M" }), "beda-spa-pos:DA7K2M");
  });

  it("ignores junk, out-of-range points, and a storage that throws", () => {
    for (const raw of ["", "nope", "null", "{}", '{"x":"0.2","y":0.7}', '{"x":4,"y":0.7}']) {
      assert.equal(readSpaPosition(MEMORY, store({ [spaPositionKey(MEMORY)]: raw })), null, raw);
    }
    const blocked = {
      getItem(): string | null {
        throw new Error("SecurityError");
      },
      setItem() {
        throw new Error("QuotaExceededError");
      },
    };
    assert.equal(readSpaPosition(MEMORY, blocked), null);
    assert.doesNotThrow(() => writeSpaPosition(MEMORY, { x: 0.3, y: 0.7 }, blocked));
    const disk = store();
    writeSpaPosition(MEMORY, { x: Number.NaN, y: 0.7 }, disk);
    writeSpaPosition({ code: "" }, { x: 0.3, y: 0.7 }, disk);
    assert.equal(readSpaPosition(MEMORY, disk), null);
  });

  it("puts a restored point on the floor and outside the pot", () => {
    assert.deepEqual(walkableSpaPoint({ x: 0, y: 1 }, SPA_BOUNDS), { x: SPA_BOUNDS.minX, y: SPA_BOUNDS.maxY });
    assert.deepEqual(walkableSpaPoint({ x: 0.3, y: 0.7 }, SPA_BOUNDS), { x: 0.3, y: 0.7 });
    // A short screen ends the floor inside the pot's ellipse.
    for (const bounds of [SPA_BOUNDS, { ...SPA_BOUNDS, maxY: 0.74 }]) {
      for (let dx = -1; dx <= 1; dx += 0.25) {
        for (let dy = -1; dy <= 1; dy += 0.25) {
          const at = walkableSpaPoint({ x: SPA_TREE.x + dx * SPA_TREE.rx, y: SPA_TREE.y + dy * SPA_TREE.ry }, bounds);
          assert.equal(ellipseContains(at, SPA_TREE), false, `${dx},${dy},${bounds.maxY}`);
          assert.ok(at.y >= bounds.minY && at.y <= bounds.maxY);
        }
      }
    }
  });
});
