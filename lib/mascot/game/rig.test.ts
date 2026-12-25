import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { SPA_SOLE_ON_SHADOW_DROP_Y } from "./actor-sheet";
import { RIG_FOOT_HOLES, RIG_LEGS, RIG_SOLE_Y, RIG_VIEW, rigArt } from "./rig";

const css = readFileSync(new URL("../../../components/mascot/game/be-da-game.css", import.meta.url), "utf8");

function cssPolygon(side: "l" | "r"): [number, number][] {
  const block = css.match(new RegExp(`\\.beda-stride-leg\\.is-${side} \\{[^}]*polygon\\(([^)]*)\\)`))?.[1] ?? "";
  return block
    .split(",")
    .map((pair) => pair.trim().split(/\s+/).map(parseFloat) as [number, number])
    .map(([x, y]) => [(x / 100) * RIG_VIEW.w, (y / 100) * RIG_VIEW.h]);
}

describe("split figure", () => {
  it("cuts the canvas lobby exactly where the HTML stride cuts", () => {
    for (const side of ["l", "r"] as const) {
      assert.deepEqual(cssPolygon(side), RIG_LEGS[side].clip);
    }
    for (const hole of RIG_FOOT_HOLES) {
      assert.ok(css.includes(`points='${hole.map((point) => point.join(",")).join(" ")}'`));
    }
  });

  it("puts the spa soles on the line the name tags are placed from", () => {
    const drop = (1 - RIG_SOLE_Y / RIG_VIEW.h + SPA_SOLE_ON_SHADOW_DROP_Y) * 100;
    assert.match(css, new RegExp(`\\.beda-spa \\.beda-stride \\{[^}]*translate: 0 ${drop.toFixed(1)}%`));
  });

  it("hangs a short sleeve unless the outfit already draws its arms", () => {
    const plain = ["/mascot/body/body_chibi.svg", "/mascot/outfits/outfit_hoodie.svg?v=8"];
    assert.match(rigArt(plain).sleeve ?? "", /arm_wave_right__hoodie\.svg/);
    assert.equal(rigArt([...plain, "/mascot/outfits/arms_up__hoodie.svg"]).sleeve, null);
    assert.equal(rigArt(["/mascot/body/body_chibi.svg", "/mascot/outfit/outfit_tank.svg"]).sleeve, null);
    assert.deepEqual(rigArt(plain).body, plain);
  });
});
