import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { mascotAssetPath } from "@/lib/mascot/asset-url";
import type { GameDress } from "@/lib/mascot/game/look";
import { mascotStack } from "@/lib/mascot/layers";
import {
  defaultSnapshot,
  resolveBeDaView,
  type BeDaGender,
  type MascotLoadout,
} from "@/lib/mascot/model";

function stack(
  gender: BeDaGender,
  missedDays: number,
  wear: Partial<MascotLoadout> = {},
  dress: GameDress | null = null,
) {
  const view = resolveBeDaView({
    snapshot: { ...defaultSnapshot(), gender, isDefault: false },
    missedDays,
    sessionHappy: false,
    locale: "vi",
  });
  return mascotStack({ ...view, loadout: { ...view.loadout, ...wear } }, { dress }).map((layer) => ({
    slot: layer.slot,
    src: mascotAssetPath(layer.src),
  }));
}

const srcs = (layers: { src: string }[]) => layers.map((layer) => layer.src);
const inSlot = (layers: { slot: string; src: string }[], slot: string) =>
  layers.find((layer) => layer.slot === slot)?.src;
const art = (file: string) => readFileSync(new URL(`../../public/mascot/${file}`, import.meta.url), "utf8");

const WARDROBE: Partial<MascotLoadout> = {
  top: "top_ao_la_ngoc",
  bottom: "bottom_quan_dai_reu_nhat",
  hairAcc: "acc_no_la_xanh",
  hat: "acc_vuong_mien_la_ngoc",
  earring: "acc_khuyen_tai_giot_suong",
  glasses: "acc_kinh_tron_la_ma",
  cheek: "acc_sticker_ma_la",
  bag: "acc_tui_la_biec",
  bracelet: "acc_vong_tay_hat_la",
};

describe("Bé Da back view (missed day 6–7)", () => {
  it("draws Nam from behind with one file, not the front hair and pajamas", () => {
    for (const day of [6, 7]) {
      const layers = stack("male", day);
      assert.equal(inSlot(layers, "body"), "/mascot/body/body_back_boy.svg");
      assert.equal(inSlot(layers, "hair"), undefined);
      assert.equal(inSlot(layers, "outfit"), undefined);
      for (const src of srcs(layers)) {
        assert.equal(src.endsWith("/body_back.svg"), false, src);
        assert.equal(/hair_boy_short|hair_sleep_buns|pajamas|\/faces\//.test(src), false, src);
      }
    }
  });

  it("ships a Nam file with no side buns, no front pajama details, and the blue palette", () => {
    const boy = art("body/body_back_boy.svg");
    assert.match(boy, /viewBox="0 0 220 250"/);
    assert.match(boy, /#CDE5FF/);
    assert.match(boy, /#7E513D/);
    assert.equal(/cx="(64|156)" cy="86"/.test(boy), false);
    assert.equal(/#FFC2D6|#FF9FBE/.test(boy), false);
    // Front pajamas: the buttons and the moon on the chest pocket.
    assert.equal(/r="2\.3"|#FFD36B/.test(boy), false);
  });

  it("keeps Nữ on the same files as before", () => {
    for (const day of [6, 7]) {
      assert.deepEqual(srcs(stack("female", day)), [
        "/mascot/glow/level_1_back.svg",
        "/mascot/props/room_moon.svg",
        "/mascot/props/room_plant.svg",
        "/mascot/props/room_pillow.svg",
        "/mascot/body/body_back.svg",
        "/mascot/outfit/outfit_cozy_pajamas.svg",
        "/mascot/hair/hair_sleep_buns.svg",
        "/mascot/messy/1.svg",
        "/mascot/glow/level_1_front.svg",
      ]);
    }
  });

  it("leaves off Nam's front-only closet and gift art, and keeps what reads from behind", () => {
    const layers = stack("male", 6, WARDROBE, {
      outfitId: "outfit_hoodie",
      hairId: "hair_twin_tails",
      clipId: "accessory_ribbon_bow",
      pose: "wave",
    });
    for (const slot of ["outfit", "hair", "arms", "gift-top", "gift-sleeve", "gift-bracelet", "gift-glasses", "gift-cheek"]) {
      assert.equal(inSlot(layers, slot), undefined, slot);
    }
    for (const slot of ["gift-bottom", "gift-bag", "gift-earring", "gift-hat", "gift-hair", "gift-fx-back", "gift-fx-front"]) {
      assert.ok(inSlot(layers, slot), slot);
    }
    assert.equal(inSlot(layers, "body"), "/mascot/body/body_back_boy.svg");
  });

  it("does not filter Nữ's closet or gift art from behind", () => {
    const layers = stack("female", 6, WARDROBE);
    for (const slot of ["hair", "gift-top", "gift-bottom", "gift-glasses", "gift-cheek", "gift-sleeve", "gift-bracelet"]) {
      assert.ok(inSlot(layers, slot), slot);
    }
    assert.equal(inSlot(layers, "body"), "/mascot/body/body_back.svg");
  });

  it("keeps Nam's front hair and pajamas in every other stage", () => {
    // normal, sleepy, sad pillow, folded arms, mirror note, pot, suitcase, door.
    for (const day of [0, 2, 3, 4, 8, 10, 12, 13, 14]) {
      const layers = stack("male", day);
      assert.equal(inSlot(layers, "hair"), "/mascot/hair/hair_boy_short.svg", `day ${day}`);
      // Folded arms (day 4) wear the copy without resting hands.
      const top = day === 4 ? "armless__outfit_pajamas_boy" : "outfit_pajamas_boy";
      assert.equal(inSlot(layers, "outfit"), `/mascot/outfits/${top}.svg`, `day ${day}`);
      assert.equal(srcs(layers).some((src) => src.includes("body_back")), false, `day ${day}`);
    }
    assert.equal(inSlot(stack("male", 4), "arms"), "/mascot/outfits/arms_crossed__pajamas_boy.svg");
  });
});
