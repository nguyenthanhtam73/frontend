import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { LOBBY_PLAYER_SPOT } from "@/lib/mascot/game/lobby";
import {
  lobbyLocalSpawnSettled,
  lobbySnapCameraOnPlayer,
  lobbyPixiCameraPad,
} from "@/lib/mascot/game/lobby-spawn-settle";
import { lobbyNavReservePx } from "@/lib/mascot/game/lobby";

const pixiSrc = readFileSync(
  fileURLToPath(new URL("./shell/pixi-runtime.ts", import.meta.url)),
  "utf8",
);
const lobbyMotionSrc = readFileSync(
  fileURLToPath(new URL("../../../components/mascot/game/use-lobby-motion.ts", import.meta.url)),
  "utf8",
);

describe("lobby spawn settle", () => {
  it("waits on the default spawn while live until hello", () => {
    assert.equal(
      lobbyLocalSpawnSettled({
        expectingLive: true,
        live: false,
        x: LOBBY_PLAYER_SPOT.x,
        y: LOBBY_PLAYER_SPOT.y,
        helloSeen: false,
      }),
      false,
    );
    assert.equal(
      lobbyLocalSpawnSettled({
        expectingLive: true,
        live: true,
        x: LOBBY_PLAYER_SPOT.x,
        y: LOBBY_PLAYER_SPOT.y,
        helloSeen: false,
      }),
      false,
    );
    assert.equal(
      lobbyLocalSpawnSettled({
        expectingLive: true,
        live: true,
        x: LOBBY_PLAYER_SPOT.x,
        y: LOBBY_PLAYER_SPOT.y,
        helloSeen: true,
      }),
      true,
    );
    assert.equal(
      lobbyLocalSpawnSettled({
        expectingLive: true,
        live: true,
        x: 0.71,
        y: 0.84,
        helloSeen: false,
      }),
      false,
    );
    assert.equal(
      lobbyLocalSpawnSettled({
        expectingLive: false,
        live: false,
        x: LOBBY_PLAYER_SPOT.x,
        y: LOBBY_PLAYER_SPOT.y,
        helloSeen: false,
      }),
      true,
    );
  });

  it("lifts the camera anchor for a south spawn above the nav reserve", () => {
    const viewW = 390;
    const viewH = 844;
    const worldW = 1200;
    const worldH = 1200;
    const pad = { top: 176, right: 148, bottom: lobbyNavReservePx(viewW) + 24, left: 68 };
    const high = lobbySnapCameraOnPlayer(
      { x: 0, y: 0, scale: 1 },
      0.5,
      0.88,
      viewW,
      viewH,
      worldW,
      worldH,
      pad,
    );
    const center = lobbySnapCameraOnPlayer(
      { x: 0, y: 0, scale: 1 },
      0.5,
      0.5,
      viewW,
      viewH,
      worldW,
      worldH,
      pad,
    );
    assert.ok(high.y < center.y, "feet near the south edge should pull the viewport up");
  });

  it("uses measured nav reserve when larger than the lobby chrome fallback", () => {
    const prev = globalThis.getComputedStyle;
    globalThis.getComputedStyle = (() =>
      ({
        getPropertyValue: (name: string) => (name === "--beda-nav-reserve" ? "160" : ""),
      }) as CSSStyleDeclaration) as typeof getComputedStyle;
    try {
      const el = { closest: () => ({}) } as unknown as HTMLElement;
      const pad = lobbyPixiCameraPad(el, 820);
      assert.ok(pad.bottom >= 160);
    } finally {
      globalThis.getComputedStyle = prev;
    }
  });

  it("clamps Pixi lobby focus after aiming at the player", () => {
    const settleSrc = readFileSync(
      fileURLToPath(new URL("./lobby-spawn-settle.ts", import.meta.url)),
      "utf8",
    );
    assert.match(settleSrc, /clampCamera\(aimed/);
  });

  it("hides Pixi Bé Da until lobby spawn settles and snaps with dock padding", () => {
    assert.match(pixiSrc, /lobbySpawnSettled/);
    assert.match(pixiSrc, /lobbyPixiCameraPad/);
    assert.match(pixiSrc, /applyLobbyPixiViewportFocus/);
    assert.match(pixiSrc, /hideLocalSpawn/);
    assert.match(pixiSrc, /centeredLayoutGen !== viewLayoutGen/);
    assert.match(pixiSrc, /holdLobbyFocus/);
    assert.match(pixiSrc, /underflow: "none"/);
    assert.match(pixiSrc, /viewport\.update\(ticker\.deltaMS\)/);
  });

  it("defers DOM lobby camera boot until spawn settles", () => {
    assert.match(lobbyMotionSrc, /spawnSettled/);
    assert.match(lobbyMotionSrc, /bootedCamera/);
    assert.match(lobbyMotionSrc, /spawnProp\.current/);
  });

  it("keeps the warm entrance veil until spawn and Pixi camera focus settle", () => {
    const lobbySrc = readFileSync(
      fileURLToPath(new URL("../../../components/mascot/game/be-da-lobby.tsx", import.meta.url)),
      "utf8",
    );
    assert.match(lobbySrc, /lobbyEntranceVeilVisible/);
    assert.match(lobbySrc, /sampleHall/);
    assert.match(lobbyMotionSrc, /SPA_NAME_FEET_GAP_PX/);
    assert.match(lobbySrc, /bedaLobbyCameraSettled/);
    assert.match(lobbySrc, /beda-lobby-entrance/);
    assert.match(pixiSrc, /bedaLobbyCameraSettled/);
  });
});