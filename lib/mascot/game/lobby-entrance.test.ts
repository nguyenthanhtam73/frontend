import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { LOBBY_PLAYER_SPOT } from "@/lib/mascot/game/lobby";
import {
  LOBBY_ENTRANCE_VEIL_MS,
  lobbyEntranceReady,
  lobbyEntranceVeilVisible,
  lobbyHideLocalUntilEntrance,
} from "@/lib/mascot/game/lobby-entrance";
import { lobbyLocalSpawnSettled } from "@/lib/mascot/game/lobby-spawn-settle";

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
    assert.equal(LOBBY_ENTRANCE_VEIL_MS, 4000);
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

  it("simulates live connect: veil stays until hello and camera on server spawn", () => {
    const spawn = (input: { live: boolean; helloSeen: boolean; x: number; y: number }) =>
      lobbyLocalSpawnSettled({ expectingLive: true, ...input });

    assert.equal(spawn({ live: false, helloSeen: false, x: LOBBY_PLAYER_SPOT.x, y: LOBBY_PLAYER_SPOT.y }), false);
    assert.equal(
      lobbyEntranceVeilVisible(
        base({ pixiFramed: true, arrivalSettled: false, cameraSettled: false, now: t0 + 400 }),
      ),
      true,
      "Pixi frame at default feet while connecting must not drop the veil",
    );

    const helloX = 0.28;
    const helloY = 0.74;
    assert.equal(spawn({ live: true, helloSeen: true, x: helloX, y: helloY }), true);
    assert.equal(
      lobbyEntranceVeilVisible(
        base({ pixiFramed: true, arrivalSettled: true, cameraSettled: true, now: t0 + 800 }),
      ),
      false,
    );
  });
});