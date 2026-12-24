/**
 * Sảnh chung entrance veil — hide the plaza until server spawn and camera match.
 */

/** Fallback if the socket is slow; never block the hall forever. */
export const LOBBY_ENTRANCE_VEIL_MS = 4000;

export type LobbyEntranceState = {
  /** Sample hall (no live socket) — no hello wait. */
  sampleHall: boolean;
  /** First hello (or equivalent) placed local feet for this session / hall. */
  arrivalSettled: boolean;
  /** Pixi drew at least one frame. */
  pixiFramed: boolean;
  /** Viewport centered on local feet at the settled coordinates. */
  cameraSettled: boolean;
  /** When the lobby tab started waiting (ms). */
  veilStartedAt: number;
  now: number;
  veilTimeoutMs?: number;
};

export function lobbyEntranceVeilVisible(state: LobbyEntranceState): boolean {
  const timeout = state.veilTimeoutMs ?? LOBBY_ENTRANCE_VEIL_MS;
  if (state.now - state.veilStartedAt >= timeout) return false;
  if (!state.pixiFramed) return true;
  if (state.sampleHall) return !state.cameraSettled;
  if (!state.arrivalSettled) return true;
  return !state.cameraSettled;
}

export function lobbyEntranceReady(state: LobbyEntranceState): boolean {
  return !lobbyEntranceVeilVisible(state);
}

/** Hide the local avatar while the veil would still cover a wrong spawn. */
export function lobbyHideLocalUntilEntrance(state: LobbyEntranceState): boolean {
  if (state.sampleHall) return lobbyEntranceVeilVisible(state) && !state.cameraSettled;
  return lobbyEntranceVeilVisible(state);
}