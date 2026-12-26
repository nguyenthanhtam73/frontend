import assert from "node:assert/strict";
import { after, describe, it, mock } from "node:test";
import { createRoot } from "react-dom/client";

import { useLobbyMotion } from "@/components/mascot/game/use-lobby-motion";
import { installMiniDom, settle } from "@/test/mini-dom";

const MAP = 2400;

describe("dom lobby remote motion", () => {
  let cleanup = () => {};
  after(() => {
    cleanup();
    mock.restoreAll();
  });

  it("keeps a figure where it was drawn when a reconnect restarts the loop", async () => {
    const host = installMiniDom();
    let clock = 1000;
    let frame: ((now: number) => void) | null = null;
    mock.method(performance, "now", () => clock);
    Object.assign(globalThis, {
      requestAnimationFrame: (next: (now: number) => void) => {
        frame = next;
        return 1;
      },
      cancelAnimationFrame: () => {
        frame = null;
      },
      matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    });

    const element = () => ({
      style: { setProperty() {} },
      dataset: {},
      setAttribute() {},
      append() {},
      classList: { add() {}, remove() {}, toggle() {} },
    });
    const vars: Record<string, string> = {};
    const pose = {
      dataset: {},
      style: {
        setProperty: (name: string, value: string) => {
          vars[name] = value;
        },
      },
      querySelector: () => null,
    };
    const frameEl = {
      ...element(),
      clientWidth: 800,
      clientHeight: 600,
      closest: () => null,
      querySelector: () => null,
      addEventListener() {},
      removeEventListener() {},
    };
    const worldEl = {
      ...element(),
      offsetWidth: MAP,
      offsetHeight: MAP,
      ownerDocument: { createElement: element },
      querySelector: (selector: string) => (selector.startsWith('[data-friend-id="may"]') ? pose : null),
    };
    const frameRef = { current: frameEl as unknown as HTMLDivElement };
    const worldRef = { current: worldEl as unknown as HTMLDivElement };

    function Probe({ x, settled }: { x: number | null; settled: boolean }) {
      useLobbyMotion({
        frameRef,
        worldRef,
        you: { x: 0.5, y: 0.62 },
        actors: x == null ? [] : [{ id: "may", x, y: 0.4, sample: false, facing: "right" }],
        onWalk: () => undefined,
        spawnSettled: settled,
        hall: 2,
      });
      return null;
    }

    const root = createRoot(host as unknown as HTMLElement);
    cleanup = () => root.unmount();
    const render = async (x: number | null, settled: boolean) => {
      root.render(<Probe x={x} settled={settled} />);
      await settle();
    };
    const run = (frames: number) => {
      for (let i = 0; i < frames; i += 1) {
        clock += 1000 / 60;
        frame?.(clock);
      }
    };
    const drawnPx = () => Number.parseFloat(vars["--mx"] ?? "");

    await render(0.3, true);
    run(2);
    assert.equal(drawnPx(), 0.3 * MAP);

    await render(0.45, true);
    run(30);
    const before = drawnPx();
    assert.ok(before > 0.3 * MAP && before < 0.45 * MAP, `${before}`);

    await render(null, false);
    run(60);
    delete vars["--mx"];
    await render(0.45, true);
    const restarted = drawnPx();
    assert.ok(restarted >= before && restarted - before < 30, `${before} → ${restarted}`);
    run(240);
    assert.equal(drawnPx(), 0.45 * MAP);
  });
});
