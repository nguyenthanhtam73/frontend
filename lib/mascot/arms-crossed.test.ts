import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { readdirSync } from "node:fs";
import { describe, it } from "node:test";

import { mascotAssetPath } from "@/lib/mascot/asset-url";
import { BOY_OUTFITS, GAME_OUTFITS } from "@/lib/mascot/game/look";
import { crossedArmsOutfitKey, crossedArmsSrc, mascotStack } from "@/lib/mascot/layers";
import { defaultSnapshot, permanentItem, resolveBeDaView } from "@/lib/mascot/model";

const root = join(process.cwd(), "public");
const onDisk = (src: string) => existsSync(join(root, mascotAssetPath(src)));

describe("crossed arms layers", () => {
  it("picks gift, outfit, and Nam keys", () => {
    assert.equal(
      crossedArmsSrc("top_la_non", "outfit_pajamas", "female"),
      "/mascot/gift/top/arms_crossed__top_la_non.svg",
    );
    assert.equal(crossedArmsOutfitKey("outfit_ao_thu", "female"), "ao_thu");
    assert.equal(crossedArmsOutfitKey("outfit_ao_thu", "male"), "ao_thu");
    assert.equal(crossedArmsOutfitKey("outfit_ao_len", "male"), "ao_len_boy");
    assert.equal(crossedArmsOutfitKey("outfit_boy_tee", "male"), "boy_tee");
    assert.equal(crossedArmsOutfitKey("outfit_cozy_pajamas", "female"), "pajamas");
  });

  it("has on-disk art for every game outfit and Nam variant", () => {
    for (const outfit of [...GAME_OUTFITS, ...BOY_OUTFITS]) {
      for (const gender of ["female", "male"] as const) {
        const src = crossedArmsSrc(undefined, outfit, gender);
        assert.ok(onDisk(src), `${gender} ${outfit} -> ${src}`);
      }
    }
  });

  it("stacks crossed arms for missed-day mood with the outfit sleeves", () => {
    const snapshot = { ...defaultSnapshot(), isDefault: false as const };
    snapshot.loadout.outfit = permanentItem("outfit_ao_thu");
    const stack = mascotStack(resolveBeDaView({ snapshot, missedDays: 4, sessionHappy: false, locale: "vi" }));
    const arms = stack.find((layer) => layer.slot === "arms");
    assert.match(arms?.src ?? "", /arms_crossed__ao_thu\.svg/);
  });
});

describe("crossed arms asset files", () => {
  it("matches every arm_chin outfit with an arms_crossed twin", () => {
    const outfits = join(root, "mascot/outfits");
    const chins = readdirSync(outfits).filter((name) => name.startsWith("arm_chin__"));
    for (const name of chins) {
      const key = name.replace(/^arm_chin__/, "");
      assert.ok(existsSync(join(outfits, `arms_crossed__${key}`)), key);
    }
  });

  it("has gift arms_crossed for each gift top chin file", () => {
    const gift = join(root, "mascot/gift/top");
    for (const name of readdirSync(gift)) {
      if (!name.startsWith("arm_chin__top_")) continue;
      const id = name.replace(/^arm_chin__/, "");
      assert.ok(existsSync(join(gift, `arms_crossed__${id}`)), id);
    }
  });

  it("has caro pouty arms for every sleeved outfit key", () => {
    const keys = [
      "pajamas",
      "hoodie",
      "vay_hoa",
      "ao_len",
      "ao_dai",
      "ao_thu",
      "ao_thun_yem",
      "boy_tee",
      "boy_hoodie",
      "boy_pajamas",
      "pajamas_boy",
      "vay_hoa_boy",
      "ao_len_boy",
      "ao_dai_boy",
    ];
    for (const key of keys) {
      assert.ok(existsSync(join(root, "mascot/outfits", `arms_crossed__${key}.svg`)), key);
    }
  });
});