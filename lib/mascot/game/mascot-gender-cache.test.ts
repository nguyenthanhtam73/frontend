import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  mascotGenderStorageKey,
  readCachedMascotGender,
  shouldDeferMascotFigure,
  writeCachedMascotGender,
} from "@/lib/mascot/game/mascot-gender-cache";

function memoryStore(): Storage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
    clear: () => map.clear(),
    key: () => null,
    length: 0,
  } as Storage;
}

describe("mascot-gender-cache", () => {
  it("scopes cached gender per user id", () => {
    const store = memoryStore();
    writeCachedMascotGender(store, "user-a", "male");
    assert.equal(readCachedMascotGender(store, "user-a"), "male");
    assert.equal(readCachedMascotGender(store, "user-b"), null);
    assert.equal(mascotGenderStorageKey("user-a"), "beda-mascot-gender:user-a");
  });

  it("returns male immediately from cache while mascot query is pending", () => {
    const store = memoryStore();
    writeCachedMascotGender(store, "u1", "male");
    assert.equal(
      shouldDeferMascotFigure({
        hasAuth: true,
        isPending: true,
        data: undefined,
        cachedGender: readCachedMascotGender(store, "u1"),
      }),
      false,
    );
    assert.equal(readCachedMascotGender(store, "u1"), "male");
  });

  it("defers the figure when pending with no cache", () => {
    assert.equal(
      shouldDeferMascotFigure({
        hasAuth: true,
        isPending: true,
        data: undefined,
        cachedGender: null,
      }),
      true,
    );
  });

  it("does not defer for logged-out demo play", () => {
    assert.equal(
      shouldDeferMascotFigure({
        hasAuth: false,
        isPending: false,
        data: undefined,
        cachedGender: null,
      }),
      false,
    );
  });

  it("does not leak another user cached gender after account switch", () => {
    const store = memoryStore();
    writeCachedMascotGender(store, "user-a", "male");
    writeCachedMascotGender(store, "user-b", "female");
    assert.equal(readCachedMascotGender(store, "user-a"), "male");
    assert.equal(readCachedMascotGender(store, "user-b"), "female");
    assert.equal(readCachedMascotGender(store, "user-c"), null);
  });
});