import { mascotAssetUrl } from "@/lib/mascot/asset-url";
import {
  DEFAULT_MASCOT_IDS,
  isKnownMascotItem,
  type MascotItemLayer,
} from "@/lib/mascot/catalog";
import type { GameDress, GamePose } from "@/lib/mascot/game/look";
import { giftDraws, giftFileId, type GiftWearHints } from "@/lib/mascot/game/gift-wear";
import { BOY_HEADBAND, isBoyHair, isBoyOutfit, isGameClip, isGameHair, isGameOutfit } from "@/lib/mascot/game/look";
import { isTreeWearClip } from "@/lib/mascot/game/room-tree";
import { applyShopWear, withoutShopGear } from "@/lib/mascot/game/shop-wear";
import { accessoryUnlocked } from "@/lib/mascot/glow";
import {
  itemLook,
  itemOpacity,
  markOpacity,
  moodLayer,
  type BeDaGender,
  type BeDaView,
  type DisheveledLevel,
  type WornItem,
} from "@/lib/mascot/model";

/** Shared with Android. Every file in public/mascot uses this viewBox. */
export const MASCOT_VIEWBOX = "0 0 220 250";

/**
 * Fixed points in that viewBox. Generated face/hair art must use these
 * and leave the other slots' anchors clear so outfits and clips still fit.
 */
export const MASCOT_ANCHORS = {
  headCenter: [110, 104],
  faceRadius: 42,
  eyeLeft: [94, 111],
  eyeRight: [126, 111],
  browLeft: [94, 99],
  browRight: [126, 99],
  mouth: [110, 130],
  cheekLeft: [84, 123],
  cheekRight: [136, 123],
  hairCrown: [110, 58],
  hairBunLeft: [64, 86],
  hairBunRight: [156, 86],
  accessoryClip: [156, 62],
  torsoCenter: [110, 168],
  outfitTop: 146,
  ground: [110, 228],
} as const;

export const FACE_PARTS = ["cheeks", "brows", "eyes", "mouth"] as const;
export type FacePart = (typeof FACE_PARTS)[number];

/** Bottom → top. Outfits stay under hair and face parts. Glow wraps the body. */
export const LAYER_ORDER = [
  "glow-back",
  "props-room",
  "body",
  "outfit",
  "hair",
  "accessory-headband",
  "face-cheeks",
  "glow",
  "skin-marks",
  "messy",
  "face-brows",
  "face-eyes",
  "face-mouth",
  "accessory",
  "glow-front",
  "props-front",
  "fx-eyelids",
  "fx-yawn",
  "fx-flies",
] as const;

export type StackLayer = {
  src: string;
  opacity: number;
  slot: string;
};

/** Stage props and flies sit around her. They are not part of her body. */
export function isSceneryLayer(slot: string): boolean {
  return slot === "props-front" || slot === "fx-flies";
}

const NO_FACE = new Set(["back_turned"]);

const REACTIONS = new Set(["laugh", "startled", "pouty"]);

/**
 * The idle yawn opens her mouth and floats a z over the face, so it only plays
 * on these faces. Every other mood or tap reaction keeps its own mouth.
 */
const YAWNING = new Set(["normal", "happy", "sleepy"]);

function equipped(
  item: WornItem,
  layer: MascotItemLayer,
  fallback: string,
  now: number,
): { id: string; opacity: number } {
  const known = isKnownMascotItem(item.id, layer);
  const look = itemLook(item.expiresAt, now);
  if (!known || look === "hidden") return { id: fallback, opacity: 1 };
  return { id: item.id, opacity: itemOpacity(look) };
}

function optionalOpacity(item: WornItem, now: number): number | null {
  const look = itemLook(item.expiresAt, now);
  if (look === "hidden") return null;
  return itemOpacity(look);
}

export function mascotStack(
  view: BeDaView,
  options: {
    reaction?: string | null;
    stepPose?: string | null;
    locale?: string;
    now?: number;
    /**
     * Game closet only. Swaps the outfit and hair files and inserts sleeves
     * and a left clip. Home Bé Da leaves this unset.
     * Order matches public/mascot/LAYERS-NEW.md.
     */
    dress?: GameDress | null;
    /**
     * Lobby and spa visitors. Happy open eyes, body shadow, hair, and clothes.
     * No room stickers, glow sparkles, star clip, or sleepy props.
     */
    crowd?: boolean;
    /** Draw the latest skin marks even on a crowd figure (the local player). */
    marks?: boolean;
  } = {},
): StackLayer[] {
  const now = options.now ?? Date.now();
  const crowd = options.crowd === true;
  const mood = crowd ? "happy" : moodLayer(view.mood);
  const layers: StackLayer[] = [];
  const push = (slot: string, src: string, opacity = 1) => {
    if (opacity <= 0) return;
    layers.push({ slot, src, opacity });
  };
  const level = view.glowLevel;
  const showAccessory = (item: WornItem) =>
    accessoryUnlocked(item.id, level, item.source === "shop" || view.shopItemIds.includes(item.id));

  // Halo sits behind the room and the body. Back view keeps this layer.
  // Crowd figures keep the body shadow only, so the glow plates stay off.
  if (!crowd) push("glow-back", glowLayerSrc(level, "back"));

  if (!crowd) {
    for (const room of view.loadout.roomItems) {
      if (!isKnownMascotItem(room.id, "room")) continue;
      const opacity = optionalOpacity(room, now);
      if (opacity == null) continue;
      push("props-room", `/mascot/props/${room.id}.svg`, opacity);
    }
  }

  const body = equipped(view.loadout.body, "body", DEFAULT_MASCOT_IDS.body, now);
  const bodyFile = mood === "back_turned" ? "body_back" : body.id;
  push("body", `/mascot/body/${bodyFile}.svg`, bodyFile === body.id ? body.opacity : 1);

  const outfit = equipped(view.loadout.outfit, "outfit", DEFAULT_MASCOT_IDS.outfit, now);
  push("outfit", `/mascot/outfit/${outfit.id}.svg`, outfit.opacity);

  const hair = equipped(view.loadout.hair, "hair", DEFAULT_MASCOT_IDS.hair, now);
  push("hair", `/mascot/hair/${hair.id}.svg`, hair.opacity);
  for (const band of view.loadout.accessories) {
    if (band.id !== DEFAULT_MASCOT_IDS.headband) continue;
    if (!showAccessory(band)) continue;
    const opacity = optionalOpacity(band, now);
    if (opacity == null || !isKnownMascotItem(band.id, "accessory")) continue;
    push("accessory-headband", `/mascot/accessory/${band.id}.svg`, opacity);
  }

  const customFace = view.loadout.face;
  const faceOpacity = customFace ? optionalOpacity(customFace, now) : null;
  const faceId = customFace && faceOpacity != null ? customFace.id : null;
  const expression =
    options.reaction && REACTIONS.has(options.reaction) ? options.reaction : mood;
  const showFace = !NO_FACE.has(mood);

  if (showFace) {
    push("face-cheeks", facePartSrc(expression, "cheeks", faceId, view.gender), faceOpacity ?? 1);
    // Face plate stays under the latest check-in marks so glow never covers them.
    // Back view skips this layer. The front sparkle file is a later slot.
    if (!crowd) push("glow", glowLayerSrc(level, "mid"));
  }

  const drawMarks = options.marks === true || (!crowd && options.marks !== false);
  if (showFace && drawMarks) {
    for (const mark of view.marks) {
      push(
        "skin-marks",
        `/mascot/skin_marks/${mark.concern}_${mark.level}.svg`,
        markOpacity(mark.level),
      );
    }
  }

  if (!crowd && view.disheveled > 0) {
    push("messy", `/mascot/messy/${view.disheveled}.svg`, 1);
  }

  if (showFace) {
    for (const part of ["brows", "eyes", "mouth"] as const) {
      push(`face-${part}`, facePartSrc(expression, part, faceId, view.gender), faceOpacity ?? 1);
    }
  }

  for (const accessory of view.loadout.accessories) {
    if (accessory.id === DEFAULT_MASCOT_IDS.headband) continue;
    if (crowd && accessory.id === "accessory_star_clip") continue;
    // The closet dress already draws this clip.
    if (options.dress?.treeClipId === accessory.id) continue;
    if (!showAccessory(accessory)) continue;
    const look = itemLook(accessory.expiresAt, now);
    if (look === "hidden") continue;
    const known = isKnownMascotItem(accessory.id, "accessory") || isTreeWearClip(accessory.id);
    push(
      "accessory",
      `/mascot/accessory/${known ? accessory.id : DEFAULT_MASCOT_IDS.accessory}.svg`,
      known ? itemOpacity(look) : 1,
    );
  }

  // Sparkles sit over the mouth and clips, under foreground props and blink/yawn.
  if (!crowd) push("glow-front", glowLayerSrc(level, "front"));

  if (!crowd) {
    for (const prop of frontProps(view, options.locale ?? "vi")) {
      push("props-front", prop, 1);
    }
  }
  if (options.stepPose) push("props-front", poseSrc(options.stepPose), 1);

  if (showFace && !crowd) {
    push("fx-eyelids", "/mascot/fx/eyelids.svg", 1);
    if (YAWNING.has(expression) && !view.neglected) push("fx-yawn", "/mascot/fx/yawn.svg", 1);
  }
  if (view.flies) push("fx-flies", "/mascot/fx/flies/flies.svg", 1);

  const dressed = options.dress ? applyGameDress(layers, options.dress) : layers;
  const gifted = applyGiftWear(dressed, withoutShopGear(view.loadout), options.dress?.pose ?? null);
  const posed = mood === "pouty_arms_crossed" ? applyCrossedArms(gifted, view.loadout.top) : gifted;
  const gendered = view.gender === "male" ? applyMaleArt(posed, options.dress) : posed;
  const worn = applyShopWear(gendered, view.loadout, options.dress?.pose ?? null);
  const drawn = mood === "pouty_arms_crossed" ? worn.map(hideRestingHands) : worn;
  return drawn.map((layer) => ({ ...layer, src: mascotAssetUrl(layer.src) }));
}

/**
 * Folded sleeves over the chest, in the colour of the top being worn. They
 * replace every other arm layer, including the gift chin rest and bracelet.
 * A shop outfit and the Nam cut are swapped in by the later passes.
 */
function applyCrossedArms(layers: StackLayer[], giftTop: string | undefined): StackLayer[] {
  const next = layers.filter(
    (layer) => layer.slot !== "arms" && layer.slot !== "gift-sleeve" && layer.slot !== "gift-bracelet",
  );
  // Home pajamas, and the pajama top kept over a lone gift bottom, have no closet id.
  const closet = next.find((layer) => layer.slot === "outfit")?.src.match(/\/outfits\/outfit_([a-z0-9_]+)\.svg$/)?.[1];
  const src = giftTop
    ? `/mascot/gift/top/arms_crossed__${giftFileId(giftTop)}.svg`
    : `/mascot/outfits/arms_crossed__${closet ?? "pajamas"}.svg`;
  const at = next.findIndex((layer) => layer.slot === "glow-front" || layer.slot.startsWith("fx-"));
  next.splice(at >= 0 ? at : next.length, 0, { slot: "arms", src, opacity: 1 });
  return next;
}

/** The top without its resting hands, which would show beside the folded arms. */
function hideRestingHands(layer: StackLayer): StackLayer {
  return { ...layer, src: layer.src.replace(/\/(outfit_|top_|base_top__)([a-z0-9_]+\.svg)$/, "/armless__$1$2") };
}

const MALE_HAIR = "/mascot/hair/hair_boy_short.svg";
const MALE_OUTFIT = "/mascot/outfits/outfit_pajamas_boy.svg";
const MALE_LEVEL_1 = "/mascot/glow/level_1_nam.svg";

/** Shared drawings that have a short-sleeve Nam version. Other outfits stay as drawn. */
const MALE_SLEEVE: Record<string, string> = {
  pajamas: "pajamas_boy",
  vay_hoa: "vay_hoa_boy",
  ao_len: "ao_len_boy",
  ao_dai: "ao_dai_boy",
};

function maleOutfitSrc(src: string): string {
  const game = src.match(/\/outfits\/outfit_([a-z0-9_]+)\.svg$/);
  if (game) {
    const id = game[1] ?? "";
    if (id.endsWith("_boy")) return src;
    const mapped = MALE_SLEEVE[id];
    return mapped ? `/mascot/outfits/outfit_${mapped}.svg` : src;
  }
  // Home still wears the cozy pajamas file. Nam keeps the blue pajamas.
  if (src.includes("/outfit/")) return MALE_OUTFIT;
  return src;
}

/** The outfit drawing Bé Da actually wears. Closet thumbnails use it too. */
export function genderOutfitSrc(src: string, gender: BeDaGender | null | undefined): string {
  return gender === "male" ? maleOutfitSrc(src) : src;
}

function maleArmSrc(src: string): string {
  return src.replace(
    /__(pajamas|vay_hoa|ao_len|ao_dai)\.svg$/,
    (_, id: string) => `__${MALE_SLEEVE[id] ?? id}.svg`,
  );
}

const BACK_BODY = "/mascot/body/body_back.svg";
/** Complete back view: short hair, blue pajamas, shorts, and slippers in one file. */
const MALE_BACK_BODY = "/mascot/body/body_back_boy.svg";

/**
 * Layers drawn for the front. From behind, the Nam body already has the hair
 * and top, and these would put a collar, sleeves, or glasses on his back.
 */
const FRONT_ONLY = new Set([
  "outfit",
  "hair",
  "arms",
  "base-top",
  "base-bottom",
  "gift-top",
  "gift-sleeve",
  "gift-bracelet",
  "gift-glasses",
  "gift-cheek",
]);

/**
 * Nam uses the drawn boy hair, the blue pajamas, and the boy versions of
 * váy hoa, áo len, and áo dài (clothes and sleeve layers). Hoodie, yếm, and
 * áo thử stay shared. Headbands and clips stay off. Faces are chosen in
 * `facePartSrc`. Dirty level 1 uses the Nam plate. The back view swaps in
 * his own body and drops `FRONT_ONLY`.
 *
 * A dress that names a boy hair or outfit (the male AI companions) is drawn as
 * given, including the blue headband.
 */
export function applyMaleArt(layers: StackLayer[], dress?: GameDress | null): StackLayer[] {
  const back = layers.some((layer) => layer.src === BACK_BODY);
  const ownHair = dress != null && isBoyHair(dress.hairId);
  const ownOutfit = dress != null && isBoyOutfit(dress.outfitId);
  const headband = dress?.headbandId === BOY_HEADBAND ? `/mascot/accessory/${BOY_HEADBAND}.svg` : null;
  const out: StackLayer[] = [];
  for (const layer of layers) {
    if (layer.src === headband) {
      out.push(layer);
      continue;
    }
    if (layer.slot.startsWith("accessory") || layer.src.includes("/accessory/")) continue;
    if (back && FRONT_ONLY.has(layer.slot)) continue;
    if (layer.src === BACK_BODY) {
      out.push({ ...layer, src: MALE_BACK_BODY });
      continue;
    }
    if (layer.slot === "hair") {
      out.push(ownHair ? layer : { ...layer, src: MALE_HAIR });
      continue;
    }
    if (layer.slot === "outfit") {
      out.push(ownOutfit ? layer : { ...layer, src: maleOutfitSrc(layer.src) });
      continue;
    }
    if (layer.slot === "arms" || layer.slot === "base-top" || layer.slot === "base-bottom") {
      out.push({ ...layer, src: maleArmSrc(layer.src) });
      continue;
    }
    if (layer.src.endsWith("/glow/level_1.svg")) {
      out.push({ ...layer, src: MALE_LEVEL_1 });
      continue;
    }
    out.push(layer);
  }
  return out;
}

/**
 * Closet art sits in the same slots as the shop outfit and hair.
 * Sleeves come right after the outfit. A flower or ribbon sits after the
 * headband and before the cheeks. The star clip stays on the right.
 */
export function applyGameDress(layers: StackLayer[], dress: GameDress): StackLayer[] {
  if (!isGameOutfit(dress.outfitId) || !isGameHair(dress.hairId)) return layers;
  const next = layers.map((layer) => {
    if (layer.slot === "outfit") return { ...layer, src: `/mascot/outfits/${dress.outfitId}.svg` };
    if (layer.slot === "hair") return { ...layer, src: `/mascot/hair/${dress.hairId}.svg` };
    return layer;
  });
  const outfitAt = next.findIndex((layer) => layer.slot === "outfit");
  if (outfitAt >= 0 && (dress.pose === "wave" || dress.pose === "cheer" || dress.pose === "poke")) {
    const arm = dress.pose === "cheer" ? "arms_up" : "arm_wave_right";
    const sleeve = dress.outfitId.replace(/^outfit_/, "");
    next.splice(outfitAt + 1, 0, {
      slot: "arms",
      src: `/mascot/outfits/${arm}__${sleeve}.svg`,
      opacity: 1,
    });
  }
  if (dress.headbandId && !next.some((layer) => layer.slot === "accessory-headband")) {
    const hairAt = next.findIndex((layer) => layer.slot === "hair");
    if (hairAt >= 0) {
      next.splice(hairAt + 1, 0, {
        slot: "accessory-headband",
        src: `/mascot/accessory/${dress.headbandId}.svg`,
        opacity: 1,
      });
    }
  }
  const clipSrc =
    dress.treeClipId && isTreeWearClip(dress.treeClipId)
      ? `/mascot/accessory/${dress.treeClipId}.svg`
      : dress.clipId && isGameClip(dress.clipId)
        ? `/mascot/accessory/${dress.clipId}.svg`
        : "";
  if (clipSrc) {
    let at = next.findIndex((layer) => layer.slot === "accessory-headband");
    if (at < 0) at = next.findIndex((layer) => layer.slot === "hair");
    if (at >= 0) {
      next.splice(at + 1, 0, {
        slot: "accessory-clip",
        src: clipSrc,
        opacity: 1,
      });
    }
  }
  return next;
}

/**
 * Tree-box clothes. Paths and order come from gift-wear.json.
 * A top or bottom replaces the one-piece outfit. A lone one keeps the other
 * pajama half (`base-top` / `base-bottom`) so she is never half bare.
 * Legs are drawn above the bottom only when that item sets legs_above.
 */
export function applyGiftWear(
  layers: StackLayer[],
  loadout: { top?: string; bottom?: string; hairAcc?: string; hat?: string; earring?: string; glasses?: string; cheek?: string; bracelet?: string; bag?: string },
  pose?: GamePose | null,
  hints?: GiftWearHints,
): StackLayer[] {
  const draws = giftDraws(loadout, pose, hints);
  if (draws.length === 0) return layers;
  let next = layers.slice();
  if (loadout.top || loadout.bottom) next = next.filter((layer) => layer.slot !== "outfit" && layer.slot !== "arms");
  const insert = (slot: string, src: string, after: string[]) => {
    let index = -1;
    for (const name of after) {
      const at = next.findIndex((layer) => layer.slot === name);
      if (at > index) index = at;
    }
    next.splice(index >= 0 ? index + 1 : next.length, 0, { slot, src, opacity: 1 });
  };
  const anchors: Record<string, string[]> = {
    "before-body": ["glow-back"],
    "after-body": ["gift-shoes", "gift-legs", "gift-bottom", "base-bottom", "body"],
    "after-hair": ["hair"],
    "after-face": ["gift-hair", "gift-glasses", "gift-hat", "gift-cheek", "face-mouth", "glow-front"],
  };
  for (const draw of draws) {
    if (draw.at === "tail") {
      next.push({ slot: draw.slot, src: draw.src, opacity: 1 });
      continue;
    }
    if (draw.at === "before-body") {
      const bodyAt = next.findIndex((layer) => layer.slot === "body");
      next.splice(bodyAt >= 0 ? bodyAt : 0, 0, { slot: draw.slot, src: draw.src, opacity: 1 });
      continue;
    }
    insert(draw.slot, draw.src, anchors[draw.at] ?? ["body"]);
  }
  return next;
}

export function glowLayerSrc(level: number, part: "back" | "mid" | "front"): string {
  if (part === "mid") return `/mascot/glow/level_${level}.svg`;
  return `/mascot/glow/level_${level}_${part}.svg`;
}

export function facePartSrc(
  expression: string,
  part: FacePart,
  faceItemId: string | null,
  gender?: BeDaGender | null,
): string {
  if (faceItemId) return `/mascot/faces/items/${faceItemId}/${part}.svg`;
  const folder = gender === "male" ? `${expression}_nam` : expression;
  return `/mascot/faces/${folder}/${part}.svg`;
}

function frontProps(view: BeDaView, locale: string): string[] {
  const mood = moodLayer(view.mood);
  const en = locale.toLowerCase().startsWith("en");
  const out: string[] = [];
  if (mood === "note_on_mirror") out.push(en ? "/mascot/props/mirror_en.svg" : "/mascot/props/mirror.svg");
  if (mood === "suitcase_leaving") out.push("/mascot/props/suitcase.svg");
  if (mood === "pot_on_head_corner") out.push("/mascot/props/pot.svg");
  if (mood === "waiting_door_sign") {
    out.push("/mascot/props/door.svg");
    const abandoned = view.sign === "abandoned";
    if (abandoned) out.push(en ? "/mascot/props/sign_abandoned_en.svg" : "/mascot/props/sign_abandoned.svg");
    else out.push(en ? "/mascot/props/sign_come_back_en.svg" : "/mascot/props/sign_come_back.svg");
  }
  if (mood === "sleepy") out.push("/mascot/props/zzz.svg");
  if (mood === "sparkle" || mood === "hug_return") out.push("/mascot/props/sparkles.svg");
  return out;
}

export function poseSrc(pose: string): string {
  return `/mascot/props/pose_${pose}.svg`;
}

export function messySlotHidden(level: DisheveledLevel, tidy: boolean): boolean {
  return tidy || level <= 0;
}
