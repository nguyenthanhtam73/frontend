/**
 * The canvas host on iPad Safari: renderer retries, a lost context, a slow load,
 * and the painted DOM lobby once Pixi gives up.
 * No `React.act`: the build runs these tests with NODE_ENV=production.
 */
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { createRoot } from "react-dom/client";

import { BeDaLobby } from "@/components/mascot/game/be-da-lobby";
import { BeDaPixiStage } from "@/components/mascot/game/be-da-pixi-stage";
import { DEFAULT_GAME_LOOK } from "@/lib/mascot/game/look";
import { PIXI_RESTORE_WAIT_MS, type PixiAttempt } from "@/lib/mascot/game/shell/pixi-guard";
import { defaultSnapshot, resolveBeDaView } from "@/lib/mascot/model";
import vi from "@/messages/vi.json";
import { byTestId, installMiniDom, settle, type MiniNode } from "@/test/mini-dom";
import { findAll } from "@/test/react-tree";

let lobbyStarts: PixiAttempt[] = [];
const runtime = require.resolve("../../../lib/mascot/game/shell/pixi-runtime");
require.cache[runtime] = {
  id: runtime,
  filename: runtime,
  loaded: true,
  exports: {
    startPixiShell: async (options: { attempt: PixiAttempt }) => {
      lobbyStarts.push(options.attempt);
      throw new Error("This browser does not support WebGL");
    },
  },
} as unknown as NodeJS.Module;

type FakeCanvas = MiniNode & { emit: (type: string) => { prevented: boolean } };

let canvases: FakeCanvas[] = [];

/** The mini DOM plus what canvas events and the DOM lobby camera touch. */
function install(): MiniNode {
  const host = installMiniDom();
  canvases = [];
  Object.assign(globalThis, {
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    },
    MutationObserver: class {
      observe() {}
      disconnect() {}
    },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
  });
  const create = document.createElement.bind(document) as unknown as (name: string) => MiniNode;
  document.createElement = ((name: string) => {
    const node = create(name);
    node.classList = { add() {}, remove() {}, toggle() {} };
    node.append = (...children: MiniNode[]) => {
      for (const child of children) (node.appendChild as (item: MiniNode) => void)(child);
    };
    if (name === "canvas") {
      const listeners = new Map<string, Set<(event: unknown) => void>>();
      node.addEventListener = (type: string, listener: (event: unknown) => void) => {
        listeners.set(type, (listeners.get(type) ?? new Set()).add(listener));
      };
      node.removeEventListener = (type: string, listener: (event: unknown) => void) => {
        listeners.get(type)?.delete(listener);
      };
      node.emit = (type: string) => {
        const seen = { prevented: false };
        for (const listener of [...(listeners.get(type) ?? [])]) {
          listener({ preventDefault: () => (seen.prevented = true) });
        }
        return seen;
      };
      canvases.push(node as FakeCanvas);
    }
    return node;
  }) as unknown as typeof document.createElement;
  return host;
}

const roots: { unmount: () => void }[] = [];

function mount(host: MiniNode, node: ReactNode) {
  const root = createRoot(host as unknown as HTMLElement);
  roots.push(root);
  root.render(node);
}

afterEach(async () => {
  for (const root of roots.splice(0)) root.unmount();
  await settle();
});

/** A stage whose shell behaves as the test says, one start per canvas. */
function stage(start: (attempt: PixiAttempt, firstFrame: () => void) => Promise<void>, readyTimeoutMs?: number) {
  const log: string[] = [];
  const host = install();
  mount(
    host,
    <BeDaPixiStage
      scene="lobby"
      art="test"
      snapshot={() => ({ scene: "lobby", sky: "morning", sprites: [] })}
      labels={{ current: null }}
      readyTimeoutMs={readyTimeoutMs}
      onReady={(engine) => log.push(`ready ${engine}`)}
      onRecover={() => log.push("recover")}
      onError={(reason) => log.push(`error ${reason}`)}
      startShell={async (_canvas, hooks, attempt) => {
        const n = canvases.length;
        log.push(`start ${attempt.engine}`);
        await start(attempt, () => setTimeout(hooks.onFirstFrame, 0));
        return { destroy: () => log.push(`destroy ${n}`), pause: () => log.push(`pause ${n}`) };
      }}
    />,
  );
  return log;
}

const drawsAtOnce = async (_attempt: PixiAttempt, firstFrame: () => void) => firstFrame();
const until = (check: () => boolean) => settle(check);

describe("Pixi canvas host", () => {
  it("retries WebGL2 failure with WebGL1 on a new canvas", async () => {
    const log = stage(async (attempt, firstFrame) => {
      if (attempt.engine === "webgl2") throw new Error("webgl2 init failed");
      assert.equal(attempt.preferWebGLVersion, 1);
      assert.equal(attempt.powerPreference, "default");
      firstFrame();
    });
    await until(() => log.includes("ready webgl1"));
    assert.deepEqual(log, ["start webgl2", "start webgl1", "ready webgl1"]);
    assert.equal(canvases.length, 2);
    assert.equal(canvases[0]!.parentNode, null);
  });

  it("reports init-failed only after every renderer failed", async () => {
    const log = stage(async () => {
      throw new Error("no renderer");
    });
    await until(() => log.includes("error init-failed"));
    assert.deepEqual(log, ["start webgl2", "start webgl1", "start canvas", "error init-failed"]);
    assert.equal(canvases.every((canvas) => canvas.parentNode === null), true);
  });

  it("rebuilds once when the context comes back, then gives up on the next loss", async () => {
    const log = stage(drawsAtOnce);
    await until(() => log.includes("ready webgl2"));
    assert.equal(canvases[0]!.emit("webglcontextlost").prevented, true);
    assert.deepEqual(log.slice(2), ["pause 1", "recover"]);
    canvases[0]!.emit("webglcontextrestored");
    await until(() => log.filter((line) => line === "ready webgl2").length === 2);
    assert.deepEqual(log.slice(4), ["destroy 1", "start webgl2", "ready webgl2"]);
    assert.equal(canvases.length, 2);
    canvases[1]!.emit("webglcontextlost");
    assert.deepEqual(log.slice(7), ["destroy 2", "error context-lost"]);
  });

  it("tries a fresh canvas when Safari never restores the context", async () => {
    const log = stage(drawsAtOnce);
    await until(() => log.includes("ready webgl2"));
    canvases[0]!.emit("webglcontextlost");
    await new Promise((resolve) => setTimeout(resolve, PIXI_RESTORE_WAIT_MS + 50));
    await until(() => log.filter((line) => line === "ready webgl2").length === 2);
    assert.equal(canvases.length, 2);
    assert.equal(log.some((line) => line.startsWith("error")), false);
  });

  it("falls back when no frame arrives in time, and destroys a shell that shows up late", async () => {
    let release = () => {};
    const log = stage(() => new Promise<void>((resolve) => (release = resolve)), 20);
    await until(() => log.includes("error ready-timeout"));
    release();
    await until(() => log.includes("destroy 1"));
    assert.deepEqual(log, ["start webgl2", "error ready-timeout", "destroy 1"]);
  });
});

const player = resolveBeDaView({
  snapshot: { ...defaultSnapshot(), isDefault: false, mood: "happy" },
  missedDays: 0,
  sessionHappy: false,
  locale: "vi",
});

describe("Sảnh chung without WebGL", () => {
  it("draws the painted park with the people on it", async () => {
    const host = install();
    lobbyStarts = [];
    mount(
      host,
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        <BeDaLobby
          sky="morning"
          player={player}
          locale="vi"
          look={DEFAULT_GAME_LOOK}
          dragLabel="Sảnh"
          selectedId=""
          actors={[]}
          you={{ x: 0.5, y: 0.62, facing: "right", pose: null, nickname: "Bạn" }}
          live={false}
          hall={1}
          hallFull={false}
          nextHall={null}
          nicknameError={false}
          onSelect={() => {}}
          onAction={() => {}}
          onWalk={() => {}}
          onNickname={() => true}
          onSwitchHall={() => {}}
        />
      </NextIntlClientProvider>,
    );
    await until(() => byTestId(host, "beda-park") != null);

    assert.deepEqual(
      lobbyStarts.map((attempt) => attempt.engine),
      ["webgl2", "webgl1", "canvas"],
    );
    const lobby = byTestId(host, "beda-lobby") as Record<string, unknown>;
    assert.equal(lobby["data-engine"], "dom");
    assert.equal(lobby["data-engine-reason"], "init-failed");
    assert.equal(byTestId(host, "beda-pixi"), null);

    const props = findAll(host, () => true).map((found) => found.props as Record<string, unknown>);
    const ground = props.find((item) => item.className === "beda-park-ground");
    assert.match(String(ground?.src), /^\/mascot\/lobby\/ground\.jpg\?v=/);
    assert.equal(props.filter((item) => String(item.className).startsWith("beda-park-piece")).length, 66);
    assert.equal(props.some((item) => item["data-frame"] === "02_fountain"), true);
    for (const flat of ["beda-plaza", "beda-fountain", "beda-tree", "beda-hill"]) {
      assert.equal(props.some((item) => item.className === flat), false, flat);
    }
    assert.equal(props.some((item) => item.className === "beda-friend-art"), true);
    assert.equal(document.body.dataset.bedaReady, "dom");
  });
});
