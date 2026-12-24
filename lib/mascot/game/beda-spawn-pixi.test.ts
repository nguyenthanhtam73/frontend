import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { pixiLocalFigureReady } from "@/lib/mascot/game/beda-spawn-pixi";

describe("pixi spawn helpers", () => {
  it("waits for a sheet actor or packed fallback children before starting spawn", () => {
    assert.equal(
      pixiLocalFigureReady({ nodes: {}, sheet: {}, root: { children: { length: 0 } } }),
      true,
    );
    assert.equal(
      pixiLocalFigureReady({
        nodes: null,
        sheet: null,
        root: { children: [{ height: 96, visible: true }] },
      }),
      true,
    );
    assert.equal(
      pixiLocalFigureReady({
        nodes: null,
        sheet: null,
        root: { children: [{ height: 0, visible: true }] },
      }),
      false,
    );
  });
});