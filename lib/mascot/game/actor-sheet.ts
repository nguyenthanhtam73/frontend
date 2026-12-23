/**
 * Bé Da spritesheet names. Each sheet is one full layer stack
 * (body, outfit, hair, accessories, glow), rasterized at 2×.
 * Pixi loads the JSON with Assets. The PNG sits beside it.
 */

import { mascotAssetPath, mascotAssetUrl } from "@/lib/mascot/asset-url";

/** CSS size of one frame. The PNG is this times SHEET_DPR. */
export const SHEET_CSS = { w: 220, h: 250 } as const;
export const SHEET_DPR = 2;
export const SHEET_FRAME = { w: SHEET_CSS.w * SHEET_DPR, h: SHEET_CSS.h * SHEET_DPR } as const;

/**
 * Shoes on the 250px sheet (body legs end at y=208).
 * The baked ground shadow hangs just below this line.
 */
export const SHEET_ANCHOR_Y = 208 / 250;
/** Spa Pixi: nudge soles down onto the sheet foot line without lifting the figure into the pot. */
export const SPA_SOLE_ON_SHADOW_DROP_Y = 0.175;

/** Hair crown Y in the shared 220×250 viewBox (`MASCOT_ANCHORS.hairCrown`). */
export const SHEET_HAIR_TOP_Y = 58;

const OUTFITS = new Set([
  "outfit_pajamas",
  "outfit_pajamas_boy",
  "outfit_ao_dai",
  "outfit_ao_dai_boy",
  "outfit_hoodie",
  "outfit_vay_hoa",
  "outfit_vay_hoa_boy",
  "outfit_ao_thun_yem",
  "outfit_ao_len",
  "outfit_ao_len_boy",
  "outfit_ao_thu",
]);

const HAIRS = new Set([
  "hair_sleep_buns",
  "hair_twin_tails",
  "hair_short_bob",
  "hair_high_pony",
  "hair_boy_short",
]);

export type ActorClip = "idle" | "walk" | "wave";

/**
 * The sheet bake paints eyelids on this idle frame only
 * (`scripts/build-beda-sheet.ts`). The looping clip skips it.
 * Each actor shows that frame on its own blink clock.
 */
export const IDLE_BLINK_FRAME = 2;

/** Open-eye idle frames. Falls back to every frame when the blink plate is missing. */
export function idleLoopIndexes(frameCount: number): number[] {
  const open: number[] = [];
  for (let i = 0; i < frameCount; i += 1) {
    if (i !== IDLE_BLINK_FRAME) open.push(i);
  }
  return open.length > 0 ? open : Array.from({ length: frameCount }, (_, i) => i);
}

export function sheetKey(outfit: string, hair: string): string {
  const worn = OUTFITS.has(outfit) ? outfit : "outfit_pajamas";
  const style = HAIRS.has(hair) ? hair : "hair_sleep_buns";
  return `${worn}__${style}`;
}

/** Stable id for one exact layer list, so a bow or a glow plate gets its own sheet. */
export function sheetKeyFromArt(art: readonly string[]): string {
  const paths = art.map(mascotAssetPath);
  const look = lookFromArt(paths);
  let hash = 2166136261;
  const text = paths.join("\n");
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${sheetKey(look.outfit, look.hair)}__${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

export function sheetJsonUrlFromArt(art: readonly string[]): string {
  return mascotAssetUrl(`/mascot/game/sheets/${sheetKeyFromArt(art)}.json`);
}

/** Pull the closet ids out of the layer list the shell already carries. */
export function lookFromArt(art: readonly string[]): { outfit: string; hair: string } {
  let outfit = "outfit_pajamas";
  let hair = "hair_sleep_buns";
  for (const raw of art) {
    const src = mascotAssetPath(raw);
    const worn = src.match(/\/outfits\/(outfit_[a-z0-9_]+)\.svg/);
    const style = src.match(/\/hair\/(hair_[a-z0-9_]+)\.svg/);
    if (worn?.[1] && OUTFITS.has(worn[1])) outfit = worn[1];
    if (style?.[1] && HAIRS.has(style[1])) hair = style[1];
  }
  return { outfit, hair };
}

/** Walking wins. A wave, cheer, or poke plays only while her feet are still. Poke uses the short wave. */
export function actorClip(moving: boolean, pose: string | null | undefined): ActorClip {
  if (moving) return "walk";
  if (pose === "wave" || pose === "cheer" || pose === "poke") return "wave";
  return "idle";
}
