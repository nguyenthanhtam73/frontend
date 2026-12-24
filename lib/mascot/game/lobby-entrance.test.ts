import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  LOBBY_ENTRANCE_VEIL_MS,
  lobbyEntranceReady,
  lobbyEntranceVeilVisible,
  lobbyHideLocalUntilEntrance,
} from "@/lib/mascot/game/lobby-entrance";

const t0 = 10_000;

function base(overrides: Partial<Parameters<typeof lobbyEntranceVeilVisible>[0]> = {}) {
  return {
    sampleHall: false,
    arrivalSettled: false,
    pixiFramed: false,
    cameraSettled: false,
    veilStartedAt: t0,
    now: t0 + 100,
    ...overrides,
  };
}

describe("lobby entrance veil", () => {
  it("holds the veil until spawn and camera settle on live halls", () => {
    assert.equal(lobbyEntranceVeilVisible(base()), true);
    assert.equal(
      lobbyEntranceVeilVisible(base({ pixiFramed: true, arrivalSettled: true, cameraSettled: true })),
      false,
    );
    assert.equal(lobbyEntranceReady(base({ pixiFramed: true, arrivalSettled: true, cameraSettled: true })), true);
  });

  it("releases on timeout fallback when the socket never settles", () => {
    const late = t0 + LOBBY_ENTRANCE_VEIL_MS + 1;
    assert.equal(lobbyEntranceVeilVisible(base({ now: late, pixiFramed: true })), false);
  });

  it("waits only for camera on sample halls", () => {
    assert.equal(lobbyEntranceVeilVisible(base({ sampleHall: true, pixiFramed: true })), true);
    assert.equal(
      lobbyEntranceVeilVisible(base({ sampleHall: true, pixiFramed: true, cameraSettled: true })),
      false,
    );
  });

  it("hides the local figure while the veil is up", () => {
    assert.equal(lobbyHideLocalUntilEntrance(base({ pixiFramed: true })), true);
    assert.equal(
      lobbyHideLocalUntilEntrance(base({ pixiFramed: true, arrivalSettled: true, cameraSettled: true })),
      false,
    );
  });
});