import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import {
  createShellLife,
  destroyShellLife,
  notePixiInitFailed,
  scheduleRecenterResume,
  attachIfMounted,
  createPixiStartGate,
  createFrameWatch,
  startVisibleTimer,
  PIXI_ATTEMPTS,
  PIXI_READY_MS,
} from "./pixi-guard";

/** A document whose visibility the test flips. */
function fakePage() {
  const listeners = new Set<() => void>();
  return {
    hidden: false,
    listeners,
    addEventListener: (_type: "visibilitychange", listener: () => void) => void listeners.add(listener),
    removeEventListener: (_type: "visibilitychange", listener: () => void) => void listeners.delete(listener),
    flip(hidden: boolean) {
      this.hidden = hidden;
      for (const listener of [...listeners]) listener();
    },
  };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("pixi start on iPad Safari", () => {
  it("gives a cold load ten to twelve seconds", () => {
    assert.ok(PIXI_READY_MS >= 10_000 && PIXI_READY_MS <= 12_000);
  });

  it("tries WebGL2, then WebGL1 at default power, then the canvas renderer", () => {
    assert.deepEqual(
      PIXI_ATTEMPTS.map((attempt) => [attempt.engine, attempt.preference, attempt.preferWebGLVersion, attempt.powerPreference]),
      [
        ["webgl2", "webgl", 2, "low-power"],
        ["webgl1", "webgl", 1, "default"],
        ["canvas", "canvas", 1, "default"],
      ],
    );
  });

  it("does not count time spent in a hidden tab", async () => {
    const page = fakePage();
    page.hidden = true;
    let expired = 0;
    startVisibleTimer(20, () => (expired += 1), page);
    await sleep(50);
    assert.equal(expired, 0);
    page.flip(false);
    await sleep(50);
    assert.equal(expired, 1);
    assert.equal(page.listeners.size, 0);
  });

  it("can be cancelled", async () => {
    const page = fakePage();
    let expired = 0;
    const cancel = startVisibleTimer(10, () => (expired += 1), page);
    cancel();
    await sleep(30);
    assert.equal(expired, 0);
    assert.equal(page.listeners.size, 0);
  });
});

describe("pixi shell lifetime", () => {
  it("does not attach a figure that loads after destroy", () => {
    const life = createShellLife();
    const attached: string[] = [];
    assert.equal(attachIfMounted(life, "figure", (value) => attached.push(value)), true);
    destroyShellLife(life, () => undefined);
    assert.equal(attachIfMounted(life, "late", (value) => attached.push(value)), false);
    assert.deepEqual(attached, ["figure"]);
  });

  it("clears the recenter timer on destroy and does not resume follow", () => {
    const life = createShellLife();
    const timers = new Map<number, () => void>();
    let next = 1;
    let resumed = false;
    let cleared = 0;
    scheduleRecenterResume(
      life,
      460,
      () => {
        resumed = true;
      },
      (fn) => {
        const id = next;
        next += 1;
        timers.set(id, fn);
        return id;
      },
      (id) => {
        cleared = id;
        timers.delete(id);
      },
    );
    const pending = life.recenterTimer;
    assert.equal(pending, 1);
    destroyShellLife(life, (id) => {
      cleared = id;
      timers.delete(id);
    });
    assert.equal(life.destroyed, true);
    assert.equal(life.recenterTimer, 0);
    assert.equal(cleared, pending);
    assert.equal(timers.has(pending), false);
    assert.equal(resumed, false);
  });

  it("clears the loading flag when Pixi init fails and still reports the fallback", () => {
    const dataset: { loading?: string } = { loading: "1" };
    let failed = 0;
    notePixiInitFailed(dataset, false, () => {
      failed += 1;
    });
    assert.equal(dataset.loading, undefined);
    assert.equal(failed, 1);
    const gone: { loading?: string } = { loading: "1" };
    notePixiInitFailed(gone, true, () => {
      failed += 1;
    });
    assert.equal(gone.loading, undefined);
    assert.equal(failed, 1);
  });

  it("keeps the room canvas above the floor when she stands at the back", () => {
    const css = readFileSync(
      path.join(path.dirname(fileURLToPath(import.meta.url)), "../../../../components/mascot/game/be-da-game.css"),
      "utf8",
    );
    const rule = css.match(/data-depth="back"\] \.beda-pixi-host \{[^}]*z-index:\s*(\d+)/);
    assert.equal(rule?.[1], "1");
  });

  it("calls onError once when the shell is late, and ignores that resolve", () => {
    const gate = createPixiStartGate();
    const errors: string[] = [];
    const destroyed: string[] = [];
    let dead = false;
    const destroy = () => destroyed.push("canvas");
    if (gate.claim()) {
      dead = true;
      destroy();
      errors.push("error");
    }
    const handle = { destroy: () => destroyed.push("stage") };
    if (dead || !gate.claim()) handle.destroy();
    else errors.push("ready");
    assert.deepEqual(errors, ["error"]);
    assert.deepEqual(destroyed, ["canvas", "stage"]);
    assert.equal(gate.claim(), false);
  });

  it("keeps the watchdog armed after init until a frame is confirmed", () => {
    const watch = createFrameWatch();
    watch.noteInit();
    assert.equal(watch.inited, true);
    assert.equal(watch.armed, true);
    assert.equal(watch.noteFrame(), true);
    assert.equal(watch.armed, false);
    assert.equal(watch.noteFrame(), false);
  });

  it("treats a lost WebGL context as the DOM fallback and ignores a late frame", () => {
    const watch = createFrameWatch();
    const destroyed: string[] = [];
    watch.noteInit();
    const handle = { destroy: () => destroyed.push("app") };
    assert.equal(watch.armed, true);
    assert.equal(watch.fail(true), true);
    handle.destroy();
    assert.equal(watch.noteFrame(), false);
    assert.equal(watch.fail(true), false);
    assert.deepEqual(destroyed, ["app"]);
  });

  it("lets a ready shell win and ignores the timeout", () => {
    const gate = createPixiStartGate();
    assert.equal(gate.claim(), true);
    assert.equal(gate.claim(), false);
  });

  it("draws one ground oval under the lobby figure and cuts the baked one", () => {
    const source = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "pixi-rig.ts"), "utf8");
    assert.equal(source.match(/paintSoftGroundShadow\(/g)?.length, 1);
    assert.match(source, /clearRect\(0, RIG_FLOOR_CUT_Y/);
  });
});
