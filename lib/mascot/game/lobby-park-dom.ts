/**
 * The park props for the DOM lobby, cut from the same atlas and layout the
 * Pixi shell draws. Every value is a percentage of the square world, so the
 * sprites line up with `ground.jpg` at any size.
 *
 * Bundled rather than fetched: the DOM lobby is what shows when loading fails.
 */

import { lobbyStackZ } from "@/lib/mascot/game/lobby";
import { LOBBY_GROUND, parkPieceDepth, type ParkKind, type ParkPiece } from "@/lib/mascot/game/lobby-park";
import atlas from "@/public/mascot/lobby/decor.json";
import layout from "@/public/mascot/lobby/layout.json";

export type ParkDomSprite = {
  key: string;
  frame: string;
  kind: ParkKind;
  sway: boolean;
  style: {
    left: string;
    top: string;
    width: string;
    height: string;
    zIndex: number;
    translate: string;
    transformOrigin: string;
    backgroundSize: string;
    backgroundPosition: string;
  };
};

const pct = (ratio: number) => `${Number((ratio * 100).toFixed(4))}%`;

const frames = atlas.frames as Record<string, { x: number; y: number; w: number; h: number }>;

export const LOBBY_PARK_SPRITES: readonly ParkDomSprite[] = (layout.pieces as ParkPiece[]).flatMap((piece, index) => {
  const frame = frames[piece.frame];
  if (!frame) return [];
  const center = piece.anchor === "center";
  return [
    {
      key: `${piece.frame}-${index}`,
      frame: piece.frame,
      kind: piece.kind,
      sway: piece.sway,
      style: {
        left: pct(piece.x),
        top: pct(piece.y),
        width: pct((frame.w / LOBBY_GROUND.size) * piece.scale),
        height: pct((frame.h / LOBBY_GROUND.size) * piece.scale),
        // The same scale as the people, so they walk in front of and behind props.
        zIndex: lobbyStackZ(parkPieceDepth(piece, frame.h)),
        translate: center ? "-50% -50%" : "-50% -100%",
        transformOrigin: center ? "50% 50%" : "50% 100%",
        backgroundSize: `${pct(atlas.meta.w / frame.w)} ${pct(atlas.meta.h / frame.h)}`,
        backgroundPosition: `${pct(frame.x / (atlas.meta.w - frame.w))} ${pct(frame.y / (atlas.meta.h - frame.h))}`,
      },
    },
  ];
});
