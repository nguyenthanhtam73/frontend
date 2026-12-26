/** Closet choices for the trial screen. Files live under public/mascot. No server round-trip. */

import { isTreeWearClip, type TreeWearClipId } from "@/lib/mascot/game/room-tree";

export const GAME_LOOK_KEY = "beda-game-look";

/** `outfits/outfit_*.svg`. Đồ ngủ uses the same drawing as the original pajamas. */
export const GAME_OUTFITS = [
  "outfit_pajamas",
  "outfit_ao_dai",
  "outfit_hoodie",
  "outfit_vay_hoa",
  "outfit_ao_thun_yem",
  "outfit_ao_len",
  "outfit_ao_thu",
] as const;

export const GAME_HAIRS = [
  "hair_sleep_buns",
  "hair_twin_tails",
  "hair_short_bob",
  "hair_high_pony",
] as const;

/** Left-side clips. The star clip stays on the right and is not one of these. */
export const GAME_CLIPS = ["accessory_flower_clip", "accessory_ribbon_bow"] as const;

/**
 * Drawn for the male AI companions. The player's closet never offers these; a
 * male player's own figure is still swapped in the layer stack.
 */
export const BOY_OUTFITS = ["outfit_boy_tee", "outfit_boy_hoodie", "outfit_boy_pajamas"] as const;
export const BOY_HAIRS = ["hair_boy_short", "hair_boy_parted"] as const;

export type BoyOutfitId = (typeof BOY_OUTFITS)[number];
export type BoyHairId = (typeof BOY_HAIRS)[number];
export type ClosetOutfitId = (typeof GAME_OUTFITS)[number];
export type GameOutfitId = ClosetOutfitId | BoyOutfitId;
export type GameHairId = (typeof GAME_HAIRS)[number] | BoyHairId;
export type GameClipId = (typeof GAME_CLIPS)[number];

/** Worn on the server's night look. Drawn over the hair, never offered as a closet clip. */
export const GAME_HEADBAND = "accessory_pink_headband";
/** Bé Gió's evening headband. No bow. */
export const BOY_HEADBAND = "accessory_blue_headband";
export type GameHeadbandId = typeof GAME_HEADBAND | typeof BOY_HEADBAND;
export type GamePose = "wave" | "cheer" | "poke";

export type GameLook = {
  outfit: GameOutfitId;
  hair: GameHairId;
  clip: GameClipId | TreeWearClipId | GameHeadbandId | null;
};

/** Passed into the layer stack. Pose adds the matching sleeve art. */
export type GameDress = {
  outfitId: GameOutfitId;
  hairId: GameHairId;
  clipId: GameClipId | null;
  pose?: GamePose | null;
  /** Tree gift clip. Drawn with the closet clip. Not a shop piece. */
  treeClipId?: string | null;
  headbandId?: GameHeadbandId | null;
};

export const DEFAULT_GAME_LOOK: GameLook = {
  outfit: "outfit_pajamas",
  hair: "hair_sleep_buns",
  clip: null,
};

const OUTFITS = new Set<string>([...GAME_OUTFITS, ...BOY_OUTFITS]);
const HAIRS = new Set<string>([...GAME_HAIRS, ...BOY_HAIRS]);
const BOY_OUTFIT_SET = new Set<string>(BOY_OUTFITS);
const BOY_HAIR_SET = new Set<string>(BOY_HAIRS);
const CLIPS = new Set<string>(GAME_CLIPS);

export function isGameOutfit(id: string): id is GameOutfitId {
  return OUTFITS.has(id);
}

export function isGameHair(id: string): id is GameHairId {
  return HAIRS.has(id);
}

export function isBoyOutfit(id: string): id is BoyOutfitId {
  return BOY_OUTFIT_SET.has(id);
}

export function isBoyHair(id: string): id is BoyHairId {
  return BOY_HAIR_SET.has(id);
}

export function isHeadband(id: string | null | undefined): id is GameHeadbandId {
  return id === GAME_HEADBAND || id === BOY_HEADBAND;
}

export function isGameClip(id: string): id is GameClipId {
  return CLIPS.has(id);
}

export function gameDress(look: GameLook, pose?: GamePose | null): GameDress {
  const treeClip = look.clip && isTreeWearClip(look.clip) ? look.clip : null;
  return {
    outfitId: look.outfit,
    hairId: look.hair,
    clipId: look.clip && isGameClip(look.clip) ? look.clip : null,
    treeClipId: treeClip,
    headbandId: isHeadband(look.clip) ? look.clip : null,
    pose: pose ?? null,
  };
}

type Store = Pick<Storage, "getItem" | "setItem">;

/** A broken or unknown value is ignored so the figure stays on the default files. */
export function readGameLook(storage: Pick<Storage, "getItem">): GameLook | null {
  const raw = storage.getItem(GAME_LOOK_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { outfit?: unknown; hair?: unknown; clip?: unknown };
    if (typeof parsed.outfit !== "string" || !isGameOutfit(parsed.outfit)) return null;
    if (typeof parsed.hair !== "string" || !isGameHair(parsed.hair)) return null;
    const clip =
      parsed.clip == null
        ? null
        : typeof parsed.clip === "string" && (isGameClip(parsed.clip) || isTreeWearClip(parsed.clip))
          ? parsed.clip
          : null;
    if (parsed.clip != null && clip == null) return null;
    return { outfit: parsed.outfit, hair: parsed.hair, clip };
  } catch {
    return null;
  }
}

export function writeGameLook(storage: Store, look: GameLook): void {
  storage.setItem(
    GAME_LOOK_KEY,
    JSON.stringify({ outfit: look.outfit, hair: look.hair, clip: look.clip }),
  );
}

/**
 * Nam's drawn hair and pajamas are applied in the layer stack.
 * Clips stay off. Nữ keeps the look the player picked.
 */
export function genderLook(look: GameLook, gender: "female" | "male" | null | undefined): GameLook {
  if (gender !== "male") return look;
  return { outfit: look.outfit, hair: look.hair, clip: null };
}

export function sameGameLook(a: GameLook, b: GameLook): boolean {
  return a.outfit === b.outfit && a.hair === b.hair && a.clip === b.clip;
}

/**
 * Closing the closet keeps the outfit just picked.
 * "care" is the personal room. "wardrobe" means the save failed and the closet stays open.
 */
export function tabAfterWardrobeClose(
  draft: GameLook,
  equipped: GameLook,
  save: (look: GameLook) => boolean,
  /** Server slots changed too, so save even when the closet look did not. */
  gearDirty = false,
): "care" | "wardrobe" {
  if (!gearDirty && sameGameLook(draft, equipped)) return "care";
  return save(draft) ? "care" : "wardrobe";
}

/** False when the device refuses the write. The caller keeps the previous look. */
export function saveGameLook(storage: Store, look: GameLook): boolean {
  try {
    writeGameLook(storage, look);
    return true;
  } catch {
    return false;
  }
}
