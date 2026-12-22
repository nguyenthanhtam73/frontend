import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { nearestWalkable } from "@/lib/mascot/game/lobby-walk";
import {
  paintDomMoveDest,
  placeDomMoveDest,
  type DomMoveDestParts,
} from "@/lib/mascot/game/dom-move-destination";
import {
  hasWalkGoal,
  isWalkingTo,
  MOVE_DEST_RING_CLASS,
  MOVE_DEST_RIPPLE_CLASS,
  normToPercent,
  routeEndpoint,
  travelEndpoint,
} from "@/lib/mascot/game/move-destination";
import { roomRoute, roomWalkGrid } from "@/lib/mascot/game/room-walk";
import { createTravel, queueTap } from "@/lib/mascot/game/stride";

const grid = roomWalkGrid();
const css = readFileSync(
  fileURLToPath(new URL("../../../components/mascot/game/be-da-game.css", import.meta.url)),
  "utf8",
);
const roomWalkSrc = readFileSync(
  fileURLToPath(new URL("../../../components/mascot/game/use-room-walk.ts", import.meta.url)),
  "utf8",
);
const lobbyMotionSrc = readFileSync(
  fileURLToPath(new URL("../../../components/mascot/game/use-lobby-motion.ts", import.meta.url)),
  "utf8",
);
const pixiSrc = readFileSync(
  fileURLToPath(new URL("./shell/pixi-runtime.ts", import.meta.url)),
  "utf8",
);

function mockClassList() {
  const items = new Set<string>();
  return {
    add(name: string) {
      items.add(name);
    },
    remove(name: string) {
      items.delete(name);
    },
    has(name: string) {
      return items.has(name);
    },
  };
}

function mockDomParts(): DomMoveDestParts {
  const ripple = {
    classList: mockClassList(),
    dataset: {} as DOMStringMap,
    offsetWidth: 1,
  };
  const root = {
    hidden: false,
    style: {} as CSSStyleDeclaration,
    dataset: {} as DOMStringMap,
  };
  const ring = { classList: mockClassList() };
  return { root, ripple, ring } as unknown as DomMoveDestParts;
}

describe("move destination marker", () => {
  it("uses the clamped route end for the personal room, not the raw tap", () => {
    const tap = { x: 0.08, y: 0.7 };
    const from = createTravel({ x: 0.5, y: 0.72 });
    const queued = queueTap(from, grid, tap);
    const snapped = nearestWalkable(grid, tap.x, tap.y);
    const route = roomRoute(grid, from, tap);
    assert.notDeepEqual(snapped, tap);
    assert.equal(travelEndpoint(queued)!.x, route[route.length - 1]!.x);
    assert.equal(travelEndpoint(queued)!.y, route[route.length - 1]!.y);
    assert.ok(isWalkingTo(queued));
  });

  it("keeps a single lobby walk goal as the endpoint", () => {
    const goal = { x: 0.62, y: 0.78 };
    assert.deepEqual(routeEndpoint(goal, []), goal);
    assert.equal(hasWalkGoal(goal), true);
    assert.equal(hasWalkGoal(null), false);
  });

  it("places percent coords and replays ripple keys on retap", () => {
    const parts = mockDomParts();
  const point = { x: 0.41, y: 0.77 };
    placeDomMoveDest(parts, point);
    assert.equal(parts.root.style.left, normToPercent(point).left);
    assert.equal(parts.root.style.top, normToPercent(point).top);
    paintDomMoveDest(parts, point, { reduced: false, rippleKey: 1 });
    assert.equal(parts.ripple.dataset.key, "1");
    assert.equal(parts.ripple.classList.has("is-on"), true);
    paintDomMoveDest(parts, point, { reduced: false, rippleKey: 2 });
    assert.equal(parts.ripple.dataset.key, "2");
    paintDomMoveDest(parts, null, { reduced: false });
    assert.equal(parts.root.hidden, true);
    assert.equal(parts.ripple.classList.has("is-on"), false);
  });

  it("respects reduced motion on the DOM marker", () => {
    const parts = mockDomParts();
    paintDomMoveDest(parts, { x: 0.5, y: 0.7 }, { reduced: true });
    assert.equal(parts.root.dataset.reduced, "1");
  });

  it("wires room and lobby walk loops to the shared marker helpers", () => {
    assert.match(roomWalkSrc, /travelEndpoint/);
    assert.match(roomWalkSrc, /syncMoveDest\(travel, true\)/);
    assert.match(lobbyMotionSrc, /ensureDomMoveDest\(world\)/);
    assert.match(lobbyMotionSrc, /syncMoveDest\(true\)/);
    assert.match(lobbyMotionSrc, /ensureDomMoveDest\(stage\)/);
    assert.match(lobbyMotionSrc, /coverSpaPlate/);
    assert.match(lobbyMotionSrc, /onPlateFit\.current = input\.onPlateFit/);
    const spaMotionBlock = lobbyMotionSrc.slice(lobbyMotionSrc.indexOf("export function useSpaMotion"));
    assert.doesNotMatch(spaMotionBlock, /enabled, input\.onPlateFit\]/);
    assert.match(pixiSrc, /paintPixiMoveDest/);
    assert.match(pixiSrc, /routeEndpoint/);
  });

  it("stays non-blocking and below overlays in CSS", () => {
    assert.match(css, /\.beda-move-dest\s*\{[^}]*pointer-events:\s*none/s);
    assert.match(css, /\.beda-move-dest__ring[^}]*pointer-events:\s*none/s);
    const markerZ = zIndex(block(css, ".beda-move-dest"));
    const sheetZ = zIndex(block(css, ".beda-sheet"));
    const navZ = zIndex(block(css, ".beda-nav"));
    const heroZ = zIndex(block(css, ".beda-hero-wrap"));
    assert.ok(markerZ > heroZ, `marker ${markerZ} should sit above the floor hero layer (${heroZ})`);
    assert.ok(markerZ < sheetZ);
    assert.ok(markerZ < navZ);
    assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.beda-move-dest__ring[\s\S]*animation:\s*none/);
    assert.match(css, new RegExp(MOVE_DEST_RIPPLE_CLASS));
    assert.match(css, new RegExp(MOVE_DEST_RING_CLASS));
  });
});

function block(cssText: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const found = cssText.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  assert.ok(found, `missing ${selector}`);
  return found[1]!;
}

function zIndex(rule: string): number {
  const found = rule.match(/z-index:\s*(\d+)/);
  assert.ok(found, `missing z-index in ${rule}`);
  return Number(found[1]);
}