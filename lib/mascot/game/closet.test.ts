import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  applyGear,
  closetItems,
  closetTabItems,
  closetTry,
  closetWearing,
  gearBody,
  gearChanged,
  type ClosetItem,
  type GearPatch,
} from "@/lib/mascot/game/closet";
import { DEFAULT_GAME_LOOK, gameDress, genderLook, type GameLook } from "@/lib/mascot/game/look";
import { mascotStack } from "@/lib/mascot/layers";
import {
  defaultSnapshot,
  permanentItem,
  resolveBeDaView,
  type BeDaGender,
  type BeDaView,
  type MascotLoadout,
  type OwnedMascotItem,
} from "@/lib/mascot/model";
import type { ShopClosetItem } from "@/lib/mascot/game/xu-shop";
import art from "@/lib/mascot/game/xu-shop-art.json";

const ART = art as Record<string, { layer?: string }>;
const GENDERS: BeDaGender[] = ["female", "male"];

const GIFT_OWNED: OwnedMascotItem[] = [
  ["top_la_non", "top"],
  ["bottom_quan_short_kem", "bottom"],
  ["acc_kep_toc_la_xanh", "hair_acc"],
  ["acc_vuong_mien_la_ngoc", "hat"],
  ["acc_khuyen_tai_giot_suong", "earring"],
  ["acc_kinh_tron_la_ma", "glasses"],
  ["acc_vong_tay_hat_la", "bracelet"],
  ["acc_tui_la_biec", "bag"],
].map(([id, layer]) => ({ id: id!, name: id!, layer: layer!, previewOnly: false }));

/** Every non-boy shop row, the way the catalog lists owned pieces. */
const SHOP: ShopClosetItem[] = Object.entries(ART)
  .filter(([id, row]) => !id.endsWith("_boy") && row.layer !== undefined)
  .map(([id, row]) => ({ id, name: id, layer: shopSlot(id, row.layer!), artId: id, kind: "accessory" as const }));

function shopSlot(id: string, src: string): string {
  if (id === "acc_bao_tay_ren") return "gloves";
  if (id === "acc_vong_tay_charm") return "bracelet";
  const dir = src.split("/")[4] ?? "";
  if (dir === "outfits") return "outfit";
  if (dir === "accessory") return /kinh|bit_mat/.test(id + src) ? "glasses" : "hat";
  const slots: Record<string, string> = {
    shoes: "shoes",
    held: "held",
    fx: "fx",
    neck: /khan/.test(src) ? "scarf" : "necklace",
    hairclip: "hair_acc",
    ears: "earring",
    bag: "bag",
    room: "room",
    ui: "name_frame",
  };
  return slots[dir] ?? "";
}

function view(gender: BeDaGender): BeDaView {
  const snapshot = defaultSnapshot();
  snapshot.gender = gender;
  return resolveBeDaView({ snapshot, missedDays: 0, sessionHappy: false, locale: "vi" });
}

function stack(base: BeDaView, look: GameLook, loadout: MascotLoadout) {
  return mascotStack(
    { ...base, loadout: { ...loadout, roomItems: [] } },
    { dress: gameDress(genderLook(look, base.gender)), crowd: true, marks: true, locale: "vi" },
  );
}

const file = (src: string) => src.split("?")[0]!;

function files(base: BeDaView, look: GameLook, loadout: MascotLoadout) {
  return stack(base, look, loadout).map((layer) => file(layer.src));
}

function outfitFile(base: BeDaView, look: GameLook, loadout: MascotLoadout) {
  return file(stack(base, look, loadout).find((layer) => layer.slot === "outfit")?.src ?? "");
}

function thumbFile(item: ClosetItem) {
  assert.notEqual(item.thumb.kind, "bubble");
  return item.thumb.kind === "bubble" ? "" : file(item.thumb.src);
}

function onDisk(src: string) {
  return existsSync(new URL(`../../../public${src}`, import.meta.url));
}

function wear(gender: BeDaGender, id: string, from: { look?: GameLook; patch?: GearPatch } = {}) {
  const base = view(gender);
  const items = closetItems({ gender, admin: true, owned: GIFT_OWNED, shop: SHOP });
  const item = items.find((row) => row.id === id);
  assert.ok(item, `${gender} closet should list ${id}`);
  const look = from.look ?? DEFAULT_GAME_LOOK;
  const next = closetTry(item, look, from.patch ?? {}, base.loadout);
  return { base, item, ...next, loadout: applyGear(base.loadout, next.patch) };
}

describe("closet thumbnails match Bé Da", () => {
  for (const [gender, expected] of [
    ["male", "/mascot/outfits/outfit_pajamas_boy.svg"],
    ["female", "/mascot/outfits/outfit_pajamas.svg"],
  ] as const) {
    it(`shows the ${gender} «Đồ ngủ» drawing that is on her body`, () => {
      const base = view(gender);
      const card = closetItems({ gender }).find((item) => item.id === "outfit_pajamas");
      assert.ok(card);
      assert.equal(thumbFile(card), expected);
      assert.equal(outfitFile(base, DEFAULT_GAME_LOOK, base.loadout), expected);
    });
  }

  it("draws the Nam pajama in blue and the Nữ pajama in pink", () => {
    const fill = (name: string) => readFileSync(new URL(`../../../public/mascot/outfits/${name}.svg`, import.meta.url), "utf8");
    assert.match(fill("outfit_pajamas_boy"), /fill="#CDE5FF"/);
    assert.match(fill("outfit_pajamas"), /fill="#FFC2D6"/);
  });

  for (const gender of GENDERS) {
    it(`puts the pictured outfit on ${gender} Bé Da, Áo thử included`, () => {
      const outfits = closetItems({ gender, admin: true, shop: SHOP }).filter((item) => item.slot === "outfit");
      assert.ok(outfits.some((item) => item.id === "outfit_ao_thu"));
      assert.ok(outfits.length > 2);
      for (const item of outfits) {
        const { base, look, loadout } = wear(gender, item.id);
        const worn = outfitFile(base, look, loadout);
        assert.ok(onDisk(worn), worn);
        if (item.source === "game") assert.equal(thumbFile(item), worn, item.id);
        else assert.equal(worn, ART[item.id]!.layer, item.id);
        assert.equal(closetWearing(item, look, loadout), true, item.id);
      }
    });

    it(`changes ${gender} Bé Da for every wearable card, using files that exist`, () => {
      const base = view(gender);
      const items = closetItems({ gender, admin: true, owned: GIFT_OWNED, shop: SHOP });
      const before = files(base, DEFAULT_GAME_LOOK, base.loadout).join();
      for (const item of items) {
        if (item.note || item.slot === "always") continue;
        if (closetWearing(item, DEFAULT_GAME_LOOK, base.loadout)) continue;
        const { look, loadout } = wear(gender, item.id);
        const after = files(base, look, loadout);
        assert.ok(after.join() !== before, `${item.id} should draw on ${gender} Bé Da`);
        for (const src of after) {
          if (src.startsWith("/mascot/")) assert.ok(onDisk(src), `${item.id}: ${src}`);
        }
        assert.equal(closetWearing(item, look, loadout), true, item.id);
      }
    });
  }

  it("uses the Nam drawing for a shop set that has one", () => {
    const male = closetItems({ gender: "male", shop: SHOP }).find((item) => item.id === "lohoi_01_boy");
    assert.ok(male);
    const { base, look, loadout } = wear("male", "lohoi_01_boy");
    assert.equal(outfitFile(base, look, loadout), ART.lohoi_01_boy!.layer);
  });
});

describe("switching pieces", () => {
  for (const gender of GENDERS) {
    it(`returns ${gender} Bé Da to her own pajama with no leftover colour`, () => {
      const pajama = gender === "male" ? "outfit_pajamas_boy.svg" : "outfit_pajamas.svg";
      const shop = wear(gender, gender === "male" ? "ngoctrai_02_boy" : "ngoctrai_02");
      const top = wear(gender, "top_la_non", { look: shop.look, patch: shop.patch });
      const back = wear(gender, "outfit_pajamas", { look: top.look, patch: top.patch });
      assert.ok(outfitFile(back.base, back.look, back.loadout).endsWith(pajama));
      assert.equal(files(back.base, back.look, back.loadout).some((src) => src.includes("/shop/")), false);
      assert.equal(files(back.base, back.look, back.loadout).some((src) => src.includes("top_la_non")), false);
    });
  }

  it("takes a hat off on the second tap", () => {
    const on = wear("female", "ngoctrai_01");
    const off = wear("female", "ngoctrai_01", { look: on.look, patch: on.patch });
    assert.equal(off.loadout.hat ?? "", "");
    assert.equal(gearChanged(off.base.loadout, off.patch), false);
  });

  it("never asks the gift box for a shop drawing", () => {
    for (const id of ["ngoctrai_01", "acc_kinh_tim", "acc_no_lua", "acc_tui_xach_mini", "acc_vong_tay_charm"]) {
      const { base, look, loadout } = wear("female", id);
      const drawn = files(base, look, loadout);
      assert.equal(drawn.some((src) => src.includes(`/gift/`) && src.includes(id)), false, id);
      assert.ok(drawn.some((src) => src.startsWith("/mascot/shop/layers/")), id);
    }
  });

  it("draws a saved tree clip as itself, not as the default star", () => {
    const base = view("female");
    const loadout = { ...base.loadout, accessories: [permanentItem("tree_clip_hoa_anh_dao")] };
    const drawn = files(base, { ...DEFAULT_GAME_LOOK, clip: "tree_clip_hoa_anh_dao" }, loadout);
    assert.equal(drawn.filter((src) => src.includes("accessory_star_clip")).length, 0);
    assert.ok(drawn.some((src) => src.includes("tree")));
  });

  it("keeps a tree clip when another slot is saved", () => {
    const base = view("female");
    const saved = { ...base.loadout, accessories: [permanentItem("tree_clip_hoa_anh_dao")] };
    const body = gearBody(saved, applyGear(saved, { hat: "ngoctrai_01" }));
    assert.ok(body.accessories.includes("tree_clip_hoa_anh_dao"));
  });
});

describe("closet tabs", () => {
  const owned: OwnedMascotItem[] = [
    ...GIFT_OWNED,
    { id: "tree_clip_la_xanh", name: "Lá xanh", layer: "hair_acc", previewOnly: false },
    { id: "tree_clip_hoa_anh_dao", name: "Hoa anh đào", layer: "hair_acc", previewOnly: false },
  ];

  it("splits accessories from collections and leaves seeds to the seed bag", () => {
    const items = closetItems({ gender: "female", owned, shop: SHOP, extras: ["accessory_star_clip"] });
    assert.ok(closetTabItems(items, "accessories").every((item) => item.accessory));
    assert.ok(closetTabItems(items, "sets").every((item) => item.set));
    assert.equal(closetTabItems(items, "mine").some((item) => item.source === "extra"), false);
    assert.deepEqual(closetTabItems(items, "seeds"), []);
  });

  it("does not offer Nam hair or clips that are never drawn on him", () => {
    const items = closetItems({ gender: "male", admin: true, owned, extras: ["accessory_star_clip"] });
    assert.equal(items.some((item) => item.source === "game" && item.slot !== "outfit"), false);
    assert.equal(items.some((item) => item.source === "extra"), false);
    assert.equal(items.find((item) => item.id === "tree_clip_hoa_anh_dao")?.note, "male-clip");
    assert.equal(items.filter((item) => item.id === "tree_clip_la_xanh").length, 1);
  });
});
