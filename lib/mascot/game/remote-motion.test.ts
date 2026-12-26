import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { emptyRemoteBook, stepRemotes } from "@/lib/game/core/movement";
import { createGait, stepGait } from "@/lib/mascot/game/gait";
import { applyLobbyMessage, emptyHall, lobbyActors, type LobbyServerMessage, type WirePerson } from "@/lib/mascot/game/lobby-live";
import {
  REMOTE_MEMORY_MS,
  REMOTE_SNAP_NORM,
  followRemote,
  isRemoteWalking,
  type RemoteBook,
  type RemoteTarget,
} from "@/lib/mascot/game/walk";

const MAP = 2400;
const PHONE_MAP = 1097;
const FRAME_MS = 1000 / 60;

/** Follows one figure frame by frame, the way a renderer does. */
function walker(start: RemoteTarget, world = MAP) {
  const book: RemoteBook = new Map();
  let now = 0;
  const step = (target: RemoteTarget, scope = 1) => {
    const motion = followRemote(book, "a", target, { now, worldW: world, worldH: world, reduced: false, scope });
    return { ...motion, now, speed: Math.hypot(motion.vx, motion.vy) };
  };
  step(start);
  return {
    book,
    frame(target: RemoteTarget, scope = 1) {
      now += FRAME_MS;
      return step(target, scope);
    },
    wait(ms: number) {
      now += ms;
    },
  };
}

describe("remote actor motion", () => {
  it("only treats a jump of at least 0.35 of the world as a respawn", () => {
    assert.ok(REMOTE_SNAP_NORM >= 0.35);
  });

  for (const gap of [0.1, 0.18, 0.25, REMOTE_SNAP_NORM - 0.01]) {
    it(`walks a ${gap.toFixed(2)} lag gap instead of teleporting`, () => {
      const figure = walker({ x: 0.3, y: 0.6 });
      const target = { x: 0.3 + gap, y: 0.6 };
      let last = figure.frame(target);
      assert.ok(isRemoteWalking(last));
      assert.ok(last.x < 0.3 + gap / 10, `first frame ${last.x}`);
      let frames = 1;
      for (; isRemoteWalking(last) && frames < 600; frames += 1) {
        const next = figure.frame(target);
        assert.ok(next.x >= last.x && next.x <= target.x, `${next.x}`);
        assert.ok((next.x - last.x) * MAP < 4, `frame step ${(next.x - last.x) * MAP}px`);
        last = next;
      }
      assert.equal(last.x, target.x);
      assert.ok((frames * FRAME_MS) / 1000 < 4.5, `took ${frames} frames`);
    });
  }

  it("covers the same ground on a slow device as on a fast one", () => {
    const walked = (fps: number) => {
      const book: RemoteBook = new Map();
      let motion = followRemote(book, "a", { x: 0.3, y: 0.6 }, { now: 0, worldW: MAP, worldH: MAP, reduced: false });
      for (let i = 1; i <= fps; i += 1) {
        const frame = { now: (i * 1000) / fps, worldW: MAP, worldH: MAP, reduced: false };
        motion = followRemote(book, "a", { x: 0.55, y: 0.6 }, frame);
      }
      return (motion.x - 0.3) * MAP;
    };
    assert.ok(Math.abs(walked(6) - walked(60)) < 25, `${walked(6)} vs ${walked(60)}`);
  });

  it("snaps a respawn-sized jump", () => {
    for (const gap of [REMOTE_SNAP_NORM + 1e-9, 0.6]) {
      const figure = walker({ x: 0.2, y: 0.6 });
      const landed = figure.frame({ x: 0.2 + gap, y: 0.6 });
      assert.equal(landed.x, 0.2 + gap);
      assert.equal(isRemoteWalking(landed), false);
    }
  });

  it("walks a stall that delivers three hops at once", () => {
    const figure = walker({ x: 0.3, y: 0.6 });
    for (let i = 0; i < 30; i += 1) figure.frame({ x: 0.314, y: 0.6 });
    figure.wait(1400);
    const target = { x: 0.356, y: 0.6 };
    const first = figure.frame(target);
    assert.ok(first.x < 0.32, `${first.x}`);
    let last = first;
    for (let i = 0; i < 120; i += 1) last = figure.frame(target);
    assert.equal(last.x, target.x);
  });

  for (const [name, world] of [["tablet", MAP], ["phone", PHONE_MAP]] as const) {
    it(`never stops between server hops on a ${name} map`, () => {
      const figure = walker({ x: 0.2, y: 0.6 }, world);
      const gait = createGait();
      // Gaps and paces inside what the server sends: 0.45–0.6s, 0.024–0.031 world units a second.
      const gaps = [0.5, 0.45, 0.6, 0.55, 0.47, 0.6, 0.52, 0.45, 0.58, 0.5, 0.6, 0.45];
      const paces = [0.024, 0.031, 0.027, 0.029, 0.024, 0.031];
      let target = { x: 0.2, y: 0.6 };
      let last = figure.frame(target);
      let slowest = Infinity;
      gaps.forEach((gapS, hop) => {
        target = { x: target.x + Math.min(0.014, paces[hop % paces.length]! * gapS), y: 0.6 };
        for (let t = 0; t < gapS * 1000 - 1; t += FRAME_MS) {
          const next = figure.frame(target);
          const stride = stepGait(gait, {
            x: next.x * world,
            y: next.y * world,
            dt: FRAME_MS / 1000,
            figureWidth: 120,
            face: next.face,
            reduced: false,
          });
          if (hop > 0) {
            slowest = Math.min(slowest, next.speed);
            assert.ok(next.x > last.x, `stood still on hop ${hop}`);
            assert.ok(stride.stepping && gait.settle === 0, `gait settled on hop ${hop}`);
          }
          last = next;
        }
      });
      assert.ok(slowest > 0.012, `slowest ${slowest}`);

      const speeds: number[] = [];
      for (let i = 0; i < 180 && isRemoteWalking(last); i += 1) {
        last = figure.frame(target);
        speeds.push(last.speed);
      }
      assert.equal(last.x, target.x);
      assert.equal(last.speed, 0);
      const braking = speeds.slice(-12, -1);
      for (let i = 1; i < braking.length; i += 1) assert.ok(braking[i]! <= braking[i - 1]! + 1e-9, `${braking}`);
      assert.ok(braking.at(-1)! < speeds[0]! / 2, `ended at ${braking.at(-1)} from ${speeds[0]}`);
    });
  }

  it("keeps her facing on a near-vertical path and turns for a real change of direction", () => {
    const figure = walker({ x: 0.5, y: 0.3, facing: "right" });
    let y = 0.3;
    for (let hop = 0; hop < 10; hop += 1) {
      y += 0.014;
      const x = 0.5 + (hop % 2 === 0 ? -0.001 : 0.001);
      for (let i = 0; i < 30; i += 1) assert.equal(figure.frame({ x, y, facing: "right" }).face, 1);
    }
    let last = figure.frame({ x: 0.45, y, facing: "left" });
    for (let i = 0; i < 30; i += 1) last = figure.frame({ x: 0.45, y, facing: "left" });
    assert.equal(last.face, -1);
  });

  it("turns a standing figure when the server says so", () => {
    const figure = walker({ x: 0.5, y: 0.5, facing: "right" });
    assert.equal(figure.frame({ x: 0.5, y: 0.5, facing: "left" }).face, -1);
  });

  it("walks on from where she was drawn after a background tab", () => {
    const figure = walker({ x: 0.3, y: 0.6 });
    figure.frame({ x: 0.31, y: 0.6 });
    figure.wait(45_000);
    const back = figure.frame({ x: 0.5, y: 0.6 });
    assert.ok(back.x < 0.33, `${back.x}`);
    assert.ok(isRemoteWalking(back));
  });

  it("starts fresh in another hall", () => {
    const figure = walker({ x: 0.3, y: 0.6 });
    assert.equal(figure.frame({ x: 0.4, y: 0.6 }, 2).x, 0.4);
  });

  it("jumps to the point when motion is reduced", () => {
    const book = emptyRemoteBook();
    stepRemotes(book, [{ id: "a", x: 0.3, y: 0.6 }], 0, MAP, MAP, true);
    assert.equal(stepRemotes(book, [{ id: "a", x: 0.4, y: 0.6 }], 16, MAP, MAP, true).get("a")?.x, 0.4);
  });
});

describe("remote actor across tick, hello, and reconnect", () => {
  const person = (x: number): WirePerson => ({
    id: "maymaymaymay",
    nickname: "Mây",
    outfit: "outfit_hoodie",
    hair: "hair_high_pony",
    accessory: "",
    x,
    y: 0.4,
    facing: "right",
    action: "walk",
  });
  const hello = (x: number): LobbyServerMessage => ({
    op: "hello",
    sessionId: "zzzzzzzzzzzz",
    lobby: 2,
    cap: 28,
    counts: [],
    people: [person(x)],
  });
  const tick = (x: number): LobbyServerMessage => ({
    op: "tick",
    lobby: 2,
    cap: 28,
    counts: [],
    upserts: [person(x)],
    left: [],
    events: [],
  });

  it("keeps position and velocity, including the gap while the socket is down", () => {
    const book = emptyRemoteBook();
    let hall = applyLobbyMessage(emptyHall(), hello(0.3));
    let live = true;
    let now = 0;
    const draw = () => {
      now += FRAME_MS;
      const actors = lobbyActors({ live, people: hall.people, selfId: hall.sessionId, hidden: new Set(), poses: {} });
      return stepRemotes(book, actors, now, MAP, MAP, false, live ? hall.lobby : 1).get("maymaymaymay");
    };
    draw();
    hall = applyLobbyMessage(hall, tick(0.4));
    for (let i = 0; i < 20; i += 1) draw();
    const walking = { ...draw()! };
    assert.ok(walking.x > 0.3 && walking.x < 0.4 && walking.vx > 0);

    for (const message of [tick(0.4), hello(0.4)]) {
      const before = { ...draw()! };
      hall = applyLobbyMessage(hall, message);
      const after = draw()!;
      assert.ok(after.x > before.x && (after.x - before.x) * MAP < 4, `${message.op} ${before.x} → ${after.x}`);
      assert.ok(Math.abs(after.vx - before.vx) < before.vx * 0.2, `${message.op} velocity ${before.vx} → ${after.vx}`);
    }

    const dropped = draw()!.x;
    live = false;
    for (let i = 0; i < 300; i += 1) assert.equal(draw(), undefined);
    live = true;
    hall = applyLobbyMessage(hall, hello(0.45));
    const back = draw()!;
    assert.ok(back.x >= dropped && (back.x - dropped) * MAP < 20, `${dropped} → ${back.x}`);
    assert.ok(back.x < 0.45);
  });

  it("forgets a figure that stayed away longer than a reconnect takes", () => {
    const book = emptyRemoteBook();
    stepRemotes(book, [{ id: "a", x: 0.3, y: 0.6 }], 0, MAP, MAP, false);
    stepRemotes(book, [], REMOTE_MEMORY_MS + 1, MAP, MAP, false);
    assert.equal(book.size, 0);
  });
});
