import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import {
  BEDA_LOADING_HANDOFF_MS,
  createBeDaLoadingSession,
  fillLoadingBar,
  joinLoadingBar,
} from "./loading-progress";

const globals = readFileSync(new URL("../../../app/globals.css", import.meta.url), "utf8");

/** A screen's DOM: `startTime` is when its bar animation began, null if it has not yet. */
function screen(startTime: number | null = null, width = 0) {
  const vars = new Map<string, string>();
  const attributes = new Map<string, string>();
  return {
    attributes,
    cssVar: (name: string) => vars.get(name),
    setAttribute: (name: string, value: string) => void attributes.set(name, value),
    offset: () => parseFloat(vars.get("--beda-loading-elapsed") ?? "0"),
    shownAt(now: number) {
      return now - (startTime ?? now) + this.offset();
    },
    style: {
      getPropertyValue: (name: string) => vars.get(name) ?? "",
      setProperty: (name: string, value: string) => void vars.set(name, value),
    },
    querySelector: () => ({ offsetWidth: width, getAnimations: () => [{ startTime }] }),
  };
}

describe("Bé Da loading progress", () => {
  it("never goes back when a later screen reports less: 60 → 20 → 85", () => {
    const session = createBeDaLoadingSession();
    assert.equal(session.join(10_000, 60), 60);
    assert.equal(session.join(10_000, 20), 60);
    assert.equal(session.join(10_000, 85), 85);
  });

  it("holds its place when a loaded/total ratio shrinks because the total grew", () => {
    const session = createBeDaLoadingSession();
    const before = session.join(10_000, (6 / 10) * 9000);
    const after = session.join(10_000, (6 / 30) * 9000);
    assert.equal(after, before);
  });

  it("carries on from server HTML that was animating long before React mounted", () => {
    const session = createBeDaLoadingSession();
    const server = screen(100);
    joinLoadingBar(session, server, 3100);
    assert.equal(server.offset(), 0, "the running bar is left where it is");

    session.leave(3200);
    const client = screen();
    joinLoadingBar(session, client, 3200);
    assert.equal(client.offset(), 3100);
  });

  it("is safe to join the same screen twice", () => {
    const session = createBeDaLoadingSession();
    joinLoadingBar(session, screen(), 1000);
    const next = screen(2000);
    joinLoadingBar(session, next, 2000);
    session.leave(2500);
    joinLoadingBar(session, next, 2500);
    assert.equal(next.shownAt(2500), 1500);
  });

  it("keeps the high-water mark across handoffs between phases", () => {
    const session = createBeDaLoadingSession();
    let now = 1000;
    let shown = session.join(now);
    for (let phase = 0; phase < 4; phase += 1) {
      now += 700;
      const release = session.hold();
      session.leave(now);
      release();
      now += BEDA_LOADING_HANDOFF_MS;
      const next = session.join(now);
      assert.ok(next > shown, `phase ${phase}: ${next} after ${shown}`);
      shown = next;
    }
  });

  it("starts over only after the bar finished and left the page", () => {
    const session = createBeDaLoadingSession();
    session.join(1000);
    const release = session.hold();
    release();
    let filled = false;
    session.whenFinished(() => {
      filled = true;
    });
    assert.equal(filled, true);
    session.leave(5000);
    assert.equal(session.join(5001), 0);
  });

  it("does not fill a closing screen while another one is still loading", () => {
    const session = createBeDaLoadingSession();
    session.join(1000);
    session.join(1000);
    const releaseTop = session.hold();
    const releaseUnder = session.hold();
    const filled: string[] = [];

    releaseTop();
    session.whenFinished(() => filled.push("top"));
    assert.equal(filled.length, 0);

    releaseUnder();
    session.whenFinished(() => filled.push("under"));
    assert.deepEqual(filled, ["top", "under"]);
  });

  it("drops a screen that left the page before the bar finished", () => {
    const session = createBeDaLoadingSession();
    const release = session.hold();
    let filled = false;
    const cancel = session.whenFinished(() => {
      filled = true;
    });
    cancel();
    release();
    session.whenFinished(() => undefined);
    assert.equal(filled, false);
  });

  it("starts over when a wait was abandoned", () => {
    const session = createBeDaLoadingSession();
    session.join(1000);
    session.leave(4000);
    assert.equal(session.join(4001 + BEDA_LOADING_HANDOFF_MS), 0);
  });

  it("fills from the width the bar already has", () => {
    const root = screen(100, 285);
    fillLoadingBar(root);
    assert.equal(root.cssVar("--beda-loading-from"), "285px");
    assert.equal(root.attributes.get("data-full"), "1");
  });

  it("does not replay the character's pop-in on a handoff", () => {
    const friend = globals.match(/\n\.beda-loading-friend \{([^}]*)\}/)?.[1] ?? "";
    assert.match(friend, /animation-delay: calc\(var\(--beda-loading-elapsed, 0ms\) \* -1\)/);
  });

  it("only grows in CSS, and finishes without restarting the animation", () => {
    const frames = globals.match(/@keyframes beda-loading-fill \{([\s\S]*?)\n\}/)?.[1] ?? "";
    const widths = [...frames.matchAll(/width:\s*(\d+)%/g)].map((match) => Number(match[1]));
    assert.ok(widths.length > 1);
    assert.deepEqual(widths, [...widths].sort((a, b) => a - b));

    const full = globals.match(/\.beda-loading\[data-full\] \.beda-loading-fill \{([^}]*)\}/)?.[1] ?? "";
    assert.match(full, /beda-loading-fill 9s[\s\S]*,\s*beda-loading-full /, "the fill stays in the list");
    assert.match(globals, /@keyframes beda-loading-full \{\s*from \{\s*min-width: var\(--beda-loading-from/);
    assert.doesNotMatch(globals, /\.is-leaving \.beda-loading-fill/);
  });
});
