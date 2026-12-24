import { isDefaultLobbySpawn, lobbyChromePad, lobbyNavReservePx } from "@/lib/mascot/game/lobby";
import { followCamera, type Camera, type CameraPad } from "@/lib/mascot/game/walk";

/** Live lobby: wait for hello or a non-default feet position before revealing Bé Da. */
export function lobbyLocalSpawnSettled(input: {
  live: boolean;
  x: number;
  y: number;
  helloSeen: boolean;
}): boolean {
  if (!input.live) return true;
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
  return followCamera(camera, playerX, playerY, viewW, viewH, worldW, worldH, 1, true, pad);
}