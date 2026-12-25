import { Container, Graphics, Sprite, Texture } from "pixi.js";

import { mascotAssetUrl } from "@/lib/mascot/asset-url";
import { paintSoftGroundShadow } from "@/lib/mascot/game/ground-shadow";
import {
  RIG_FLOOR_CUT_Y,
  RIG_FOOT_HOLES,
  RIG_LEGS,
  RIG_LIDS_BOX,
  RIG_SLEEVE_HANG,
  RIG_SLEEVE_PIVOT,
  RIG_SOLE_Y,
  RIG_VIEW,
  boundsOf,
  rigArt,
} from "@/lib/mascot/game/rig";
import { armPose } from "@/lib/mascot/game/sheet-arms";
import type { GaitStep } from "@/lib/mascot/game/gait";

/**
 * The lobby's Bé Da: the same split figure as `.beda-stride`, drawn from the
 * SVG layers at the size it is on screen, so it stays sharp at any zoom.
 */

/** Matches the CSS `beda-breath-y` loop. */
const BREATH_MS = 3400;
const BLINK_MS = 140;
/** A pinch must rest this long before the figure is drawn again. */
const SHARPEN_AFTER_MS = 180;
const MAX_TEXELS = 5;

type Box = { x: number; y: number; w: number; h: number };

export type Rig = {
  root: Container;
  turn: Container;
  shadow: Graphics;
  parts: { legL: Sprite; legR: Sprite; body: Sprite; armR: Sprite; armL: Sprite; lids: Sprite };
  art: { body: string[]; sleeve: string | null };
  /** Texels per viewBox unit of the textures on stage. */
  texels: number;
  wanted: number;
  wantedAt: number;
  drawing: boolean;
  destroyed: boolean;
  shadowSize: string;
  blinkAt: number;
};

const images = new Map<string, Promise<HTMLImageElement | null>>();

function loadImage(src: string): Promise<HTMLImageElement | null> {
  const url = mascotAssetUrl(src);
  let pending = images.get(url);
  if (!pending) {
    pending = new Promise((resolve) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => resolve(image);
      image.onerror = () => {
        images.delete(url);
        resolve(null);
      };
      image.src = url;
    });
    images.set(url, pending);
  }
  return pending;
}

function canvasOf(box: Box, texels: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(box.w * texels));
  canvas.height = Math.max(1, Math.ceil(box.h * texels));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  // Everything after this is drawn in viewBox units.
  ctx.setTransform(texels, 0, 0, texels, -box.x * texels, -box.y * texels);
  return [canvas, ctx];
}

function trace(ctx: CanvasRenderingContext2D, points: readonly (readonly [number, number])[]) {
  ctx.beginPath();
  points.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

const FULL: Box = { x: 0, y: 0, w: RIG_VIEW.w, h: RIG_VIEW.h };

async function draw(art: Rig["art"], texels: number) {
  const [layers, sleeve, lids] = await Promise.all([
    Promise.all(art.body.map(loadImage)),
    art.sleeve ? loadImage(art.sleeve) : Promise.resolve(null),
    loadImage("/mascot/fx/eyelids.svg"),
  ]);
  if (!layers.some(Boolean)) return null;
  const whole = (box: Box) => {
    const made = canvasOf(box, texels);
    if (!made) return null;
    for (const layer of layers) if (layer) made[1].drawImage(layer, 0, 0, RIG_VIEW.w, RIG_VIEW.h);
    return made;
  };
  const leg = (side: "l" | "r") => {
    const clip = RIG_LEGS[side].clip;
    const box = boundsOf(clip);
    const made = canvasOf(box, texels);
    if (!made) return null;
    const [canvas, ctx] = made;
    trace(ctx, clip);
    ctx.clip();
    for (const layer of layers) if (layer) ctx.drawImage(layer, 0, 0, RIG_VIEW.w, RIG_VIEW.h);
    return { canvas, box };
  };
  const body = whole(FULL);
  if (body) {
    const [, ctx] = body;
    ctx.globalCompositeOperation = "destination-out";
    for (const hole of RIG_FOOT_HOLES) {
      trace(ctx, hole);
      ctx.fill();
    }
    ctx.clearRect(0, RIG_FLOOR_CUT_Y, RIG_VIEW.w, RIG_VIEW.h - RIG_FLOOR_CUT_Y);
  }
  const single = (image: HTMLImageElement | null, box: Box) => {
    const made = image ? canvasOf(box, texels) : null;
    if (!made || !image) return null;
    made[1].drawImage(image, 0, 0, RIG_VIEW.w, RIG_VIEW.h);
    return { canvas: made[0], box };
  };
  return {
    legL: leg("l"),
    legR: leg("r"),
    body: body ? { canvas: body[0], box: FULL } : null,
    arm: single(sleeve, FULL),
    lids: single(lids, RIG_LIDS_BOX),
  };
}

function swap(sprite: Sprite, canvas: HTMLCanvasElement | null) {
  const old = sprite.texture;
  sprite.texture = canvas ? Texture.from(canvas) : Texture.EMPTY;
  sprite.visible = Boolean(canvas);
  if (old !== Texture.EMPTY) old.destroy(true);
}

function place(sprite: Sprite, box: Box, pivot: readonly [number, number], texels: number, mirrored = false) {
  sprite.pivot.set((pivot[0] - box.x) * texels, (pivot[1] - box.y) * texels);
  sprite.scale.set((mirrored ? -1 : 1) / texels, 1 / texels);
  sprite.position.set(mirrored ? RIG_VIEW.w - pivot[0] : pivot[0], pivot[1]);
}

function apply(rig: Rig, drawn: NonNullable<Awaited<ReturnType<typeof draw>>>, texels: number) {
  const { legL, legR, body, armR, armL, lids } = rig.parts;
  swap(legL, drawn.legL?.canvas ?? null);
  swap(legR, drawn.legR?.canvas ?? null);
  swap(body, drawn.body?.canvas ?? null);
  // Both sleeves share one texture; the left one is the mirror.
  swap(armR, drawn.arm?.canvas ?? null);
  armL.texture = armR.texture;
  armL.visible = armR.visible;
  swap(lids, drawn.lids?.canvas ?? null);
  if (drawn.legL) place(legL, drawn.legL.box, RIG_LEGS.l.pivot, texels);
  if (drawn.legR) place(legR, drawn.legR.box, RIG_LEGS.r.pivot, texels);
  place(body, FULL, [0, 0], texels);
  const shoulder = [RIG_SLEEVE_PIVOT.x, RIG_SLEEVE_PIVOT.y] as const;
  place(armR, FULL, shoulder, texels);
  place(armL, FULL, shoulder, texels, true);
  place(lids, RIG_LIDS_BOX, [RIG_LIDS_BOX.x, RIG_LIDS_BOX.y], texels);
  rig.texels = texels;
}

/** Quarter steps, so small camera moves do not redraw the figure. */
function bucket(texels: number): number {
  return Math.min(MAX_TEXELS, Math.max(0.5, Math.ceil(texels * 4) / 4));
}

/** Builds and draws a rig. Null when none of its layers could load. */
export async function createRig(art: readonly string[], texels: number): Promise<Rig | null> {
  const wanted = bucket(texels);
  const split = rigArt(art);
  const drawn = await draw(split, wanted);
  if (!drawn) return null;
  const root = new Container();
  root.eventMode = "none";
  const shadow = new Graphics();
  const turn = new Container();
  turn.pivot.set(RIG_VIEW.w / 2, RIG_SOLE_Y);
  const parts = {
    legL: new Sprite(),
    legR: new Sprite(),
    body: new Sprite(),
    armR: new Sprite(),
    armL: new Sprite(),
    lids: new Sprite(),
  };
  turn.addChild(parts.legL, parts.legR, parts.body, parts.armR, parts.armL, parts.lids);
  root.addChild(shadow, turn);
  const rig: Rig = {
    root,
    turn,
    shadow,
    parts,
    art: split,
    texels: wanted,
    wanted,
    wantedAt: 0,
    drawing: false,
    destroyed: false,
    shadowSize: "",
    blinkAt: performance.now() + 800 + Math.random() * 3200,
  };
  apply(rig, drawn, wanted);
  return rig;
}

function sharpen(rig: Rig, texels: number, now: number) {
  const next = bucket(texels);
  if (next !== rig.wanted) {
    rig.wanted = next;
    rig.wantedAt = now;
    return;
  }
  // Redraw when it would be upscaled, or is more than twice the size needed.
  if (rig.drawing || now - rig.wantedAt < SHARPEN_AFTER_MS) return;
  if (next <= rig.texels && next * 2 > rig.texels) return;
  rig.drawing = true;
  void draw(rig.art, next)
    .then((drawn) => {
      if (drawn && !rig.destroyed) apply(rig, drawn, next);
    })
    .finally(() => {
      rig.drawing = false;
    });
}

/** `frame` lengths are world pixels; the figure is `height` world pixels tall. */
export function drawRig(
  rig: Rig,
  input: {
    height: number;
    face: -1 | 1;
    frame: GaitStep;
    wave: boolean;
    now: number;
    reduced: boolean;
    /** Screen pixels of the framebuffer per world pixel. */
    pixelScale: number;
    night: boolean;
  },
): void {
  const { frame, height, now, reduced } = input;
  const unit = height / RIG_VIEW.h;
  sharpen(rig, unit * input.pixelScale, now);

  const size = `${Math.round(height)}|${input.night}`;
  if (rig.shadowSize !== size) {
    rig.shadowSize = size;
    paintSoftGroundShadow(rig.shadow, unit * RIG_VIEW.w, height, input.night);
  }
  rig.shadow.scale.set(frame.shadow);

  const breath = reduced || frame.stepping ? 0 : (1 - Math.cos((now / BREATH_MS) * Math.PI * 2)) / 2;
  rig.turn.scale.set(input.face * unit * frame.sx * (1 - 0.008 * breath), unit * frame.sy * (1 + 0.022 * breath));

  const rad = Math.PI / 180;
  const bob = frame.bob / unit;
  const { legL, legR, body, armR, armL, lids } = rig.parts;
  legL.position.y = RIG_LEGS.l.pivot[1] + frame.ly / unit;
  legL.rotation = frame.la * rad;
  legR.position.y = RIG_LEGS.r.pivot[1] + frame.ry / unit;
  legR.rotation = frame.ra * rad;
  body.position.y = bob;
  const swing = (RIG_SLEEVE_HANG + frame.arm) * rad;
  const wag = armPose("wave", Math.floor(now / 110) % 6).right * rad;
  armR.position.y = RIG_SLEEVE_PIVOT.y + bob;
  armR.rotation = input.wave && !frame.stepping ? wag : swing;
  armL.position.y = RIG_SLEEVE_PIVOT.y + bob;
  armL.rotation = -swing;

  if (now > rig.blinkAt + BLINK_MS) rig.blinkAt = now + 2600 + Math.random() * 3200;
  lids.position.y = RIG_LIDS_BOX.y + bob;
  lids.alpha = !reduced && now >= rig.blinkAt ? 1 : 0;
}

export function destroyRig(rig: Rig): void {
  rig.destroyed = true;
  const { legL, legR, body, armR, lids } = rig.parts;
  for (const sprite of [legL, legR, body, armR, lids]) {
    if (sprite.texture !== Texture.EMPTY) sprite.texture.destroy(true);
  }
  rig.root.destroy({ children: true, texture: false, textureSource: false });
}
