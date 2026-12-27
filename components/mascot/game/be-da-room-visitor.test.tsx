/**
 * Today's visitor in the private room: her size next to Bé Da, and that she is
 * never in the way of a walk or a floor tap.
 * No `React.act`: the build runs these tests with NODE_ENV=production.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { after, describe, it } from "node:test";
import { useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";

import { useRoomWalk } from "@/components/mascot/game/use-room-walk";
import { FIGURE_FEET, ROOM_PROP_Z, roomVisitorLayer } from "@/lib/mascot/game/room-walk";
import { installMiniDom, settle } from "@/test/mini-dom";

const css = (file: string) =>
  readFileSync(path.join(process.cwd(), "components/mascot/game", file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Innermost rules, including those inside media queries. */
const rules = (source: string) =>
  [...source.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({
    selectors: selector!.split(",").map((part) => part.trim()),
    body: body!,
  }));

const aiRules = rules(css("be-da-ai.css"));
const gameCss = css("be-da-game.css");
const value = (body: string, property: string) =>
  body.match(new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]+)`))?.[1]?.trim();
const ruleFor = (selector: string) => aiRules.find((rule) => rule.selectors.includes(selector))!.body;
const all = (selector: string) => aiRules.filter((rule) => rule.selectors.includes(selector));

describe("the visitor's size", () => {
  it("is taken from Bé Da's own floor width, at about 85–95% of it", () => {
    assert.deepEqual(
      [...gameCss.matchAll(/--beda-floor-figure:\s*([^;]+);/g)].map((match) => match[1]),
      ["clamp(168px, 44vw, 220px)", "clamp(180px, 20vw, 240px)"],
    );
    const hero = rules(gameCss).filter(
      (rule) => rule.selectors.includes(".beda-hero-wrap.is-floor") && value(rule.body, "width"),
    );
    assert.deepEqual(hero.map((rule) => value(rule.body, "width")), ["var(--beda-floor-figure)"]);

    const size = value(ruleFor(".beda-visitor"), "--visitor-figure")!;
    const factor = Number(size.match(/^calc\(var\(--beda-floor-figure\) \* ([\d.]+)\)$/)?.[1]);
    assert.ok(factor >= 0.85 && factor <= 0.95, size);
    assert.deepEqual(
      all(".beda-ai-body.beda-visitor-body").map((rule) => value(rule.body, "width")).filter(Boolean),
      ["var(--visitor-figure)"],
    );
  });

  it("is not shrunk again on any screen", () => {
    assert.equal(all(".beda-visitor").filter((rule) => value(rule.body, "--visitor-figure")).length, 1);
    assert.equal(all(".beda-ai-body.beda-visitor-body").filter((rule) => value(rule.body, "width")).length, 1);
    for (const rule of [...all(".beda-visitor"), ...all(".beda-ai-body.beda-visitor-body")]) {
      assert.equal(value(rule.body, "scale") ?? value(rule.body, "transform") ?? value(rule.body, "zoom"), undefined);
    }
  });

  it("stands above the bottom dock", () => {
    const bottoms = all(".beda-visitor").map((rule) => value(rule.body, "bottom")).filter(Boolean);
    assert.ok(bottoms.length > 0);
    for (const bottom of bottoms) assert.match(bottom!, /^calc\(var\(--beda-nav-reserve\) \+ \d+px\)$/);
  });
});

describe("taps and layers", () => {
  it("lets every tap through except «Chào»", () => {
    assert.equal(value(ruleFor(".beda-visitor"), "pointer-events"), "none");
    const open = aiRules.filter(
      (rule) => rule.selectors.some((s) => s.includes("beda-visitor")) && value(rule.body, "pointer-events") === "auto",
    );
    assert.deepEqual(open.flatMap((rule) => rule.selectors), [".beda-visitor-greet"]);
  });

  it("keeps the bubble under her and sorts the rest by the feet", () => {
    for (const rule of all(".beda-visitor")) assert.equal(value(rule.body, "z-index"), undefined);
    const bubble = Number(value(ruleFor(".beda-visitor-bubble"), "z-index"));
    for (const selector of [".beda-ai-body.beda-visitor-body", ".beda-visitor-name", ".beda-visitor-greet"]) {
      assert.ok(all(selector).some((rule) => value(rule.body, "z-index") === "var(--visitor-z, 44)"), selector);
    }
    const inFront = roomVisitorLayer(0.7, 0.76);
    const behind = roomVisitorLayer(0.8, 0.76);
    assert.ok(inFront > ROOM_PROP_Z, "her feet are higher, so the visitor paints over her");
    assert.ok(behind < ROOM_PROP_Z, "she is lower on the screen, so she paints over the visitor");
    assert.ok(bubble < behind && bubble < ROOM_PROP_Z);
  });
});

describe("walking past the visitor", () => {
  const WIDTH = 390;
  const HEIGHT = 844;
  const BODY = { left: 4, right: 155, top: 503, bottom: 675, width: 151, height: 172 };
  let unmount = () => {};
  after(() => unmount());

  it("reaches the floor behind and in front of her, and swaps the layer", async () => {
    const host = installMiniDom();
    const frames: FrameRequestCallback[] = [];
    Object.assign(globalThis, {
      matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
      requestAnimationFrame: (callback: FrameRequestCallback) => frames.push(callback),
      cancelAnimationFrame: () => {},
      Image: class {
        src = "";
        decode() {
          return Promise.reject(new Error("no mask here; use the built-in floor"));
        }
      },
    });
    const doc = document as unknown as { createElement: (name: string) => object };
    const create = doc.createElement;
    doc.createElement = (name) =>
      Object.assign(create(name), { append() {}, classList: { add() {}, remove() {} } });

    const style = () => {
      const set: Record<string, string> = {};
      return { set, setProperty: (name: string, next: string) => void (set[name] = next) };
    };
    const heroStyle = style();
    const hero = {
      style: heroStyle,
      dataset: {} as Record<string, string>,
      clientWidth: 172,
      offsetWidth: 172,
      querySelector: () => null,
      getBoundingClientRect: () => ({ bottom: Number(heroStyle.set["--ry"] ?? 0.72) * HEIGHT }),
    };
    const visitorStyle = style();
    const visitor = {
      style: visitorStyle,
      getBoundingClientRect: () => BODY,
      querySelector: (selector: string) =>
        selector === ".beda-visitor-body" ? { getBoundingClientRect: () => BODY } : null,
    };
    const listeners: Record<string, (event: object) => void> = {};
    const frame = {
      ownerDocument: document,
      parentElement: null,
      clientWidth: WIDTH,
      clientHeight: HEIGHT,
      append() {},
      closest: () => null,
      querySelector: (selector: string) => (selector === ".beda-visitor" ? visitor : null),
      querySelectorAll: () => [],
      getBoundingClientRect: () => ({ left: 0, top: 0, width: WIDTH, height: HEIGHT }),
      addEventListener: (type: string, listener: (event: object) => void) => void (listeners[type] = listener),
      removeEventListener() {},
    };

    function Walker() {
      const { frameRef, heroRef } = useRoomWalk(true, false, true);
      useLayoutEffect(() => {
        frameRef.current = frame as unknown as HTMLDivElement;
        heroRef.current = hero as unknown as HTMLDivElement;
      }, [frameRef, heroRef]);
      return null;
    }
    const root = createRoot(host as unknown as HTMLElement);
    unmount = () => root.unmount();
    root.render(<Walker />);
    await settle(() => listeners.pointerup != null && frames.length > 0);
    await settle();

    let clock = performance.now();
    const walkTo = (x: number, y: number) => {
      const tap = { button: 0, pointerId: 1, clientX: x * WIDTH, clientY: y * HEIGHT, target: null };
      listeners.pointerdown!(tap);
      listeners.pointerup!(tap);
      for (let i = 0; i < 600 && frames.length > 0; i += 1) frames.shift()!((clock += 50));
      return { x: Number(hero.dataset.nx), y: Number(hero.dataset.ny) };
    };
    const near = (at: { x: number; y: number }, x: number, y: number) =>
      assert.ok(Math.abs(at.x - x) < 0.04 && Math.abs(at.y - y) < 0.03, `stopped at ${at.x},${at.y}, not ${x},${y}`);

    const feet = (BODY.top + BODY.height * FIGURE_FEET) / HEIGHT;
    near(walkTo(0.16, 0.69), 0.16, 0.69);
    assert.ok(0.69 < feet);
    assert.equal(visitorStyle.set["--visitor-z"], String(roomVisitorLayer(0.69, feet)));

    near(walkTo(0.16, 0.8), 0.16, 0.8);
    assert.equal(visitorStyle.set["--visitor-z"], String(roomVisitorLayer(0.8, feet)));
  });
});
