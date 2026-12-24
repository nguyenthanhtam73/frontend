import { isDefaultLobbySpawn, lobbyChromePad, lobbyNavReservePx } from "@/lib/mascot/game/lobby";
import { clampCamera, followCamera, type Camera, type CameraPad } from "@/lib/mascot/game/walk";

/** Live lobby: wait for hello or a non-default feet position before revealing Bé Da. */
export function lobbyLocalSpawnSettled(input: {
  /** Socket join in flight — keep veil until hello even when `live` is still false. */
  expectingLive: boolean;
  live: boolean;
  x: number;
  y: number;
  helloSeen: boolean;
}): boolean {
  if (input.expectingLive && !input.helloSeen) return false;
  if (!input.live) return !input.expectingLive;
  if (input.helloSeen) return true;
  return !isDefaultLobbySpawn(input.x, input.y);
}

/** Bottom chrome for Pixi — measured nav reserve wins over the CSS fallback estimate. */
export function lobbyPixiCameraPad(root: HTMLElement | null, viewW: number): CameraPad {
  const game = root?.closest(".beda-game") ?? root;
  const measured =
    game != null
      ? Number.parseFloat(getComputedStyle(game).getPropertyValue("--beda-nav-reserve")) || 0
      : 0;
  const chrome = lobbyChromePad(viewW);
  const bottom = Math.max(chrome.bottom, measured > 0 ? measured : lobbyNavReservePx(viewW));
  return { top: chrome.top, right: chrome.right, bottom, left: chrome.left };
}

/** Initial lobby focus: same anchor as DOM follow (above the dock), hard snap. */
export function lobbySnapCameraOnPlayer(
  camera: Camera,
  playerX: number,
  playerY: number,
  viewW: number,
  viewH: number,
  worldW: number,
  worldH: number,
  pad: CameraPad,
): Camera {
  const aimed = followCamera(camera, playerX, playerY, viewW, viewH, worldW, worldH, 1, true, pad);
  const clamped = clampCamera(aimed, viewW, viewH, worldW, worldH, pad);
  const feetScreen = clamped.y + playerY * worldH * clamped.scale;
  const maxFeet = viewH - pad.bottom - (viewW < 420 ? 36 : 28);
  if (feetScreen <= maxFeet) return clamped;
  const lifted = { ...clamped, y: clamped.y - (feetScreen - maxFeet) };
  return clampCamera(lifted, viewW, viewH, worldW, worldH, pad);
}

type PixiViewportFocus = {
  position: { set: (x: number, y: number) => void };
  scale: { x: number };
  x: number;
  y: number;
};

/** Pixi-viewport focus via viewport translation (no moveCenter — it resets plugins). */
export function applyLobbyPixiViewportFocus(
  viewport: PixiViewportFocus,
  playerX: number,
  playerY: number,
  viewW: number,
  viewH: number,
  worldW: number,
  worldH: number,
  pad: CameraPad,
): void {
  const focus = lobbySnapCameraOnPlayer(
    { x: viewport.x, y: viewport.y, scale: viewport.scale.x },
    playerX,
    playerY,
    viewW,
    viewH,
    worldW,
    worldH,
    pad,
  );
  viewport.position.set(focus.x, focus.y);
}