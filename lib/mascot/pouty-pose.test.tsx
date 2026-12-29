import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";

import { BeDaFigure } from "@/components/mascot/be-da-figure";
import { mascotAssetPath } from "@/lib/mascot/asset-url";
import { BOY_OUTFITS, DEFAULT_GAME_LOOK, GAME_OUTFITS, gameDress, type GameOutfitId } from "@/lib/mascot/game/look";
import artMap from "@/lib/mascot/game/xu-shop-art.json";
import { gameRoomView } from "@/lib/mascot/game/room-view";
import { mascotStack } from "@/lib/mascot/layers";
import { defaultSnapshot, resolveBeDaView, type BeDaGender, type BeDaView, type MascotLoadout } from "@/lib/mascot/model";

const MASCOT = new URL("../../public/mascot/", import.meta.url);
const GENDERS = ["female", "male"] as const;

const shopOutfits = Object.entries(artMap as Record<string, { layer?: string }>).filter(([, row]) =>
  row.layer?.includes("/shop/layers/outfits/"),
);
const giftTops = readdirSync(new URL("gift/top/", MASCOT))
  .filter((name) => name.startsWith("top_"))
  .map((name) => name.replace(/\.svg$/, ""));

const crossedFiles = ["outfits/", "shop/layers/outfits/", "gift/top/"].flatMap((dir) =>
  readdirSync(new URL(dir, MASCOT))
    .filter((name) => name.startsWith("arms_crossed__"))
    .map((name) => `${dir}${name}`),
);

function view(gender: BeDaGender, mood: string, loadout: Partial<MascotLoadout> = {}): BeDaView {
  const base = resolveBeDaView({
    snapshot: { ...defaultSnapshot(), gender, isDefault: false, mood },
    missedDays: 0,
    sessionHappy: false,
    locale: "vi",
  });
  return { ...base, mood, loadout: { ...base.loadout, ...loadout } };
}

function arms(player: BeDaView, outfit?: GameOutfitId) {
  const dress = outfit ? gameDress({ ...DEFAULT_GAME_LOOK, outfit }) : null;
  return mascotStack(player, { dress })
    .filter((layer) => /arm|bracelet/.test(layer.slot))
    .map((layer) => mascotAssetPath(layer.src).replace("/mascot/", ""));
}

function assertOnly(drawn: string[], file: string) {
  assert.deepEqual(drawn, [file]);
  assert.ok(existsSync(new URL(file, MASCOT)), file);
}

describe("crossed arms art", () => {
  it("covers every outfit and gift top", () => {
    for (const dir of ["outfits/", "shop/layers/outfits/", "gift/top/"]) {
      for (const name of readdirSync(new URL(dir, MASCOT))) {
        if (!name.startsWith("arm_wave_right__")) continue;
        const crossed = `${dir}${name.replace("arm_wave_right__", "arms_crossed__")}`;
        assert.ok(crossedFiles.includes(crossed), crossed);
      }
    }
    assert.equal(crossedFiles.length, 32);
  });

  it("stays inside the torso outline and mirrors left to right", () => {
    for (const file of crossedFiles) {
      const svg = readFileSync(new URL(file, MASCOT), "utf8");
      const xs: number[] = [];
      for (const [tag, d] of svg.matchAll(/<path d="([^"]+)"[^>]*\/>/g)) {
        const half = Number(tag.match(/stroke-width="([\d.]+)"/)?.[1] ?? 0) / 2;
        for (const [, x] of d!.matchAll(/(-?[\d.]+) -?[\d.]+/g)) {
          xs.push(Number(x));
          // The tops' side outlines run down x=79 and x=141 at arm height.
          assert.ok(Number(x) - half >= 79 && Number(x) + half <= 141, `${file} reaches x=${x}`);
        }
      }
      assert.equal(Math.round((Math.min(...xs) + Math.max(...xs)) * 10) / 10, 220, file);
    }
  });

  it("gives short-sleeved tops bare forearms", () => {
    const svg = (id: string) => readFileSync(new URL(`gift/top/arms_crossed__${id}.svg`, MASCOT), "utf8");
    assert.match(svg("top_la_non"), /stroke="#FFE4DA"/);
    assert.equal(svg("top_ao_ke_la_me").includes('stroke="#FFE4DA"'), false);
  });
});

describe("crossed arms on the figure", () => {
  it("matches the closet outfit, with the Nam cut where he has one", () => {
    for (const outfit of [...GAME_OUTFITS, ...BOY_OUTFITS]) {
      const id = outfit.replace(/^outfit_/, "");
      for (const gender of GENDERS) {
        const boyCut = gender === "male" && ["pajamas", "vay_hoa", "ao_len", "ao_dai"].includes(id);
        assertOnly(
          arms(view(gender, "pouty_arms_crossed"), outfit),
          `outfits/arms_crossed__${id}${boyCut ? "_boy" : ""}.svg`,
        );
      }
    }
  });

  it("matches the Xu shop outfit and leaves its gloves and bracelet off", () => {
    assert.ok(shopOutfits.length > 0);
    for (const [id] of shopOutfits) {
      for (const gender of GENDERS) {
        const player = view(gender, "pouty_arms_crossed", {
          outfit: { id, expiresAt: null },
          gloves: "acc_bao_tay_ren",
          bracelet: "acc_vong_tay_charm",
        });
        const drawn = arms(player, "outfit_hoodie");
        assert.equal(drawn.length, 1, id);
        assert.match(drawn[0]!, /^shop\/layers\/outfits\/arms_crossed__xu_/);
        assert.ok(existsSync(new URL(drawn[0]!, MASCOT)), drawn[0]);
      }
    }
  });

  it("matches a gift top, and the pajama top kept over a lone gift bottom", () => {
    for (const gender of GENDERS) {
      for (const top of giftTops) {
        assertOnly(arms(view(gender, "pouty_arms_crossed", { top }), "outfit_hoodie"), `gift/top/arms_crossed__${top}.svg`);
      }
      assertOnly(
        arms(view(gender, "pouty_arms_crossed", { bottom: "bottom_vay_xoe_la_ngoc" }), "outfit_hoodie"),
        `outfits/arms_crossed__pajamas${gender === "male" ? "_boy" : ""}.svg`,
      );
    }
  });
});

describe("resting hands beside the torso", () => {
  const HAND = /<circle cx="(?:82|138)(?:\.00)?" cy="158(?:\.00)?"/;

  function withHands(player: BeDaView, outfit?: GameOutfitId): string[] {
    const dress = outfit ? gameDress({ ...DEFAULT_GAME_LOOK, outfit }) : null;
    return mascotStack(player, { dress })
      .filter((layer) => /outfit|base-top|gift-top/.test(layer.slot))
      .map((layer) => mascotAssetPath(layer.src).replace("/mascot/", ""))
      .filter((file) => HAND.test(readFileSync(new URL(file, MASCOT), "utf8")));
  }

  it("are gone from every top while her arms are folded", () => {
    for (const gender of GENDERS) {
      const pouty = (loadout: Partial<MascotLoadout> = {}) => view(gender, "pouty_arms_crossed", loadout);
      assert.deepEqual(withHands(pouty()), [], "home");
      for (const outfit of [...GAME_OUTFITS, ...BOY_OUTFITS]) assert.deepEqual(withHands(pouty(), outfit), [], outfit);
      for (const [id] of shopOutfits) {
        assert.deepEqual(withHands(pouty({ outfit: { id, expiresAt: null } }), "outfit_pajamas"), [], id);
      }
      for (const top of giftTops) assert.deepEqual(withHands(pouty({ top }), "outfit_pajamas"), [], top);
      assert.deepEqual(withHands(pouty({ bottom: "bottom_vay_xoe_la_ngoc" }), "outfit_pajamas"), [], "lone bottom");
    }
  });

  it("stay on her other poses", () => {
    assert.equal(withHands(view("female", "normal"), "outfit_hoodie").length, 1);
  });
});

describe("idle yawn", () => {
  const MOODS: [string, boolean][] = [
    ["normal", true],
    ["sleepy", true],
    ["sad", false],
    ["sad_pillow", false],
    ["grumpy", false],
    ["pouty_arms_crossed", false],
    ["back_turned", false],
    ["note_on_mirror", false],
    ["pot_on_head_corner", false],
    ["suitcase_leaving", false],
    ["waiting_door_sign", false],
    ["hug_return", false],
    ["happy", true],
    ["sparkle", false],
    ["acne", false],
    ["oily", false],
    ["dry", false],
    ["red", false],
    ["dark_spot", false],
  ];

  for (const [mood, yawns] of MOODS) {
    it(`${yawns ? "plays" : "stays off"} for ${mood}`, () => {
      for (const gender of GENDERS) {
        const html = renderToStaticMarkup(<BeDaFigure view={view(gender, mood)} locale="vi" />);
        assert.equal(html.includes("fx/yawn.svg"), yawns, gender);
        assert.equal(html.includes("be-da-yawn"), yawns, gender);
      }
    });
  }

  it("stays off when a neglected day is drawn with the sleepy face", () => {
    for (const gender of GENDERS) {
      for (const mood of [
        "sad_pillow",
        "pouty_arms_crossed",
        "back_turned",
        "note_on_mirror",
        "pot_on_head_corner",
        "suitcase_leaving",
        "waiting_door_sign",
      ]) {
        const cosy = gameRoomView(view(gender, mood));
        assert.equal(cosy.mood, "sleepy");
        for (const shown of [cosy, gameRoomView(cosy)]) {
          const html = renderToStaticMarkup(<BeDaFigure view={shown} locale="vi" />);
          assert.equal(html.includes("fx/yawn.svg"), false, `${gender} ${mood}`);
        }
      }
      const sleepy = renderToStaticMarkup(<BeDaFigure view={gameRoomView(view(gender, "sleepy"))} locale="vi" />);
      assert.equal(sleepy.includes("fx/yawn.svg"), true, gender);
    }
  });

  it("stops while a tap reaction holds her face", () => {
    const yawning = (reaction: string) =>
      mascotStack(view("female", "normal"), { reaction }).some((layer) => layer.slot === "fx-yawn");
    for (const reaction of ["pouty", "laugh", "startled"]) assert.equal(yawning(reaction), false, reaction);
  });
});
