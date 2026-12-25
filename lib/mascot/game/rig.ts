/**
 * Where a Bé Da splits into legs, body, and short sleeves, in the 220×250
 * figure. The canvas lobby cuts with these numbers; the `.beda-stride` CSS
 * cuts the HTML figure with the same ones.
 */

import { mascotAssetPath } from "@/lib/mascot/asset-url";
import { IDLE_HANG, sleeveArmSrc } from "@/lib/mascot/game/sheet-arms";

export const RIG_VIEW = { w: 220, h: 250 } as const;
/** The soles stand on this row. */
export const RIG_SOLE_Y = 208;
/** The body file bakes a floor oval below this row. The game draws its own shadow. */
export const RIG_FLOOR_CUT_Y = 220;
export const RIG_SLEEVE_PIVOT = { x: 0.627 * RIG_VIEW.w, y: 0.632 * RIG_VIEW.h } as const;
export const RIG_SLEEVE_HANG = IDLE_HANG;
/** The box that holds the closed eyes of `fx/eyelids.svg`. */
export const RIG_LIDS_BOX = { x: 80, y: 94, w: 60, h: 36 } as const;

type Point = readonly [number, number];

const pct = (points: readonly Point[]): Point[] =>
  points.map(([x, y]) => [(x / 100) * RIG_VIEW.w, (y / 100) * RIG_VIEW.h]);

export const RIG_LEGS = {
  l: {
    pivot: pct([[44.09, 73.6]])[0]!,
    clip: pct([
      [38.64, 77],
      [49.55, 77],
      [49.55, 78.8],
      [50, 83.2],
      [49.09, 87.2],
      [44.09, 87.6],
      [39.09, 87.2],
      [38.18, 83.2],
      [38.64, 78.8],
    ]),
  },
  r: {
    pivot: pct([[55.91, 73.6]])[0]!,
    clip: pct([
      [50.45, 77],
      [61.36, 77],
      [61.36, 78.8],
      [61.82, 83.2],
      [60.91, 87.2],
      [55.91, 87.6],
      [50.91, 87.2],
      [50, 83.2],
      [50.45, 78.8],
    ]),
  },
} as const;

/** Shoes cut out of the body so only the stepping legs draw them. */
export const RIG_FOOT_HOLES: readonly (readonly Point[])[] = [
  [
    [85, 197],
    [109, 197],
    [110, 208],
    [108, 218],
    [97, 219],
    [86, 218],
    [84, 208],
  ],
  [
    [111, 197],
    [135, 197],
    [136, 208],
    [134, 218],
    [123, 219],
    [112, 218],
    [110, 208],
  ],
];

export function boundsOf(points: readonly Point[]): { x: number; y: number; w: number; h: number } {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const x = Math.floor(Math.min(...xs));
  const y = Math.floor(Math.min(...ys));
  return { x, y, w: Math.ceil(Math.max(...xs)) - x, h: Math.ceil(Math.max(...ys)) - y };
}

/** Body layers in draw order, plus the hanging sleeve drawn over them when no arm layer replaces it. */
export function rigArt(art: readonly string[]): { body: string[]; sleeve: string | null } {
  const paths = art.map(mascotAssetPath);
  const outfit = art.find((_, index) => /\/outfits\/outfit_/.test(paths[index]!));
  const armed = paths.some((path) => /\/outfits\/arms?_/.test(path));
  return { body: [...art], sleeve: outfit && !armed ? sleeveArmSrc(outfit) : null };
}
