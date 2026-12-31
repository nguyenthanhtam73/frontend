import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, it } from "node:test";

import { mascotAssetPath } from "@/lib/mascot/asset-url";
import { applyGear, type GearPatch } from "@/lib/mascot/game/closet";
import type { GameDress } from "@/lib/mascot/game/look";
import { mascotStack } from "@/lib/mascot/layers";
import {
  defaultSnapshot,
  resolveBeDaView,
  type BeDaGender,
} from "@/lib/mascot/model";

const OUT = "/mascot/outfits";
const GENDERS: readonly { gender: BeDaGender; suffix: string }[] = [
  { gender: "female", suffix: "" },
  { gender: "male", suffix: "_boy" },
];
const gift = (dir: string) =>
  readdirSync(new URL(`../../../public/mascot/gift/${dir}/`, import.meta.url))
    .filter((file) => file.endsWith(".svg") && !file.includes("__"))
    .map((file) => file.replace(/\.svg$/, ""));
const TOPS = gift("top");
const BOTTOMS = gift("bottom");

function stack(
  gender: BeDaGender,
  wear: GearPatch,
  { dress = null, crowd = false, missedDays = 0 }: { dress?: GameDress | null; crowd?: boolean; missedDays?: number } = {},
) {
  const view = resolveBeDaView({
    snapshot: { ...defaultSnapshot(), gender, isDefault: false },
    missedDays,
    sessionHappy: false,
    locale: "vi",
  });
  const loadout = applyGear(view.loadout, wear);
  return mascotStack({ ...view, loadout }, { dress, crowd }).map((layer) => ({
    slot: layer.slot,
    src: mascotAssetPath(layer.src),
  }));
}

type Layers = ReturnType<typeof stack>;
const slots = (layers: Layers) => layers.map((layer) => layer.slot);
const inSlot = (layers: Layers, slot: string) => layers.find((layer) => layer.slot === slot)?.src;

const dressed = (pose: GameDress["pose"]): GameDress => ({
  outfitId: "outfit_ao_dai",
  hairId: "hair_sleep_buns",
  clipId: null,
  pose,
});

describe("lone gift top or bottom", () => {
  for (const { gender, suffix } of GENDERS) {
    it(`keeps pajama pants and slippers under every lone top (${gender})`, () => {
      assert.ok(TOPS.length > 0);
      for (const top of TOPS) {
        for (const crowd of [false, true]) {
          const layers = stack(gender, { top }, { crowd });
          assert.equal(inSlot(layers, "base-bottom"), `${OUT}/base_bottom__pajamas${suffix}.svg`, top);
          assert.ok(slots(layers).indexOf("body") < slots(layers).indexOf("base-bottom"), top);
          assert.ok(slots(layers).indexOf("base-bottom") < slots(layers).indexOf("gift-top"), top);
          assert.equal(inSlot(layers, "outfit"), undefined, top);
          assert.equal(inSlot(layers, "base-top"), undefined, top);
        }
      }
    });

    it(`keeps a pajama shirt over every lone bottom (${gender})`, () => {
      assert.ok(BOTTOMS.length > 0);
      for (const bottom of BOTTOMS) {
        const layers = stack(gender, { bottom });
        assert.equal(inSlot(layers, "base-top"), `${OUT}/base_top__pajamas${suffix}.svg`, bottom);
        assert.ok(slots(layers).indexOf("gift-bottom") < slots(layers).indexOf("base-top"), bottom);
        assert.ok(slots(layers).indexOf("base-top") < slots(layers).indexOf("hair"), bottom);
        assert.equal(inSlot(layers, "outfit"), undefined, bottom);
        assert.equal(inSlot(layers, "base-bottom"), undefined, bottom);
        assert.equal(inSlot(layers, "arms"), undefined, bottom);
      }
    });

    it(`gives the pajama shirt its sleeve when she waves (${gender})`, () => {
      const wave = stack(gender, { bottom: "bottom_quan_short_kem" }, { dress: dressed("wave") });
      assert.equal(inSlot(wave, "arms"), `${OUT}/arm_wave_right__pajamas${suffix}.svg`);
      const cheer = stack(gender, { bottom: "bottom_quan_short_kem" }, { dress: dressed("cheer") });
      assert.equal(inSlot(cheer, "arms"), `${OUT}/arms_up__pajamas${suffix}.svg`);
    });

    it(`adds no pajama half to a combo or a one-piece outfit (${gender})`, () => {
      const combo = stack(gender, { top: "top_la_non", bottom: "bottom_quan_short_kem" });
      assert.deepEqual(
        slots(combo).filter((slot) => slot.startsWith("base-") || slot.startsWith("gift-") || slot === "outfit"),
        ["gift-bottom", "gift-top", "gift-sleeve"],
      );
      for (const layers of [stack(gender, {}), stack(gender, {}, { dress: dressed(null) })]) {
        assert.ok(inSlot(layers, "outfit"));
        assert.equal(slots(layers).some((slot) => slot.startsWith("base-")), false);
      }
    });
  }

  it("still draws Nam front-facing with gift pieces during back_turned neglect days", () => {
    for (const wear of [{ top: "top_la_non" }, { bottom: "bottom_quan_short_kem" }]) {
      const layers = stack("male", wear, { missedDays: 6 });
      assert.equal(layers.some((layer) => layer.src.includes("body_back")), false);
      assert.ok(layers.some((layer) => layer.src.includes("/faces/")));
    }
  });

  it("ships all four halves, with legs covered and no shirt on the pants", () => {
    for (const name of ["base_top__pajamas", "base_top__pajamas_boy", "base_bottom__pajamas", "base_bottom__pajamas_boy"]) {
      const url = new URL(`../../../public${OUT}/${name}.svg`, import.meta.url);
      assert.ok(existsSync(url), name);
      const svg = readFileSync(url, "utf8");
      assert.match(svg, /viewBox="0 0 220 250"/);
      assert.equal(/M88 145/.test(svg), name.startsWith("base_top"), name);
      assert.equal(/M86\.5 213\.5/.test(svg), name.startsWith("base_bottom"), name);
    }
  });
});
