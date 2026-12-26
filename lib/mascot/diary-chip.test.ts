import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  CHIP_BUBBLE_KEYS,
  CHIP_COLLAPSED_KEY,
  chestWaiting,
  chipBubble,
  chipClearance,
  chipMood,
  chipNotice,
  chipProgress,
  chipRoute,
  coversAny,
  pendingSteps,
  placePopover,
  readChipCollapsed,
  writeChipCollapsed,
  type ChipProgress,
} from "@/lib/mascot/diary-chip";
import en from "../../messages/en.json";
import vi from "../../messages/vi.json";

const progress = (am: number, amTotal: number, pm: number, pmTotal: number): ChipProgress => ({
  morning: { done: am, total: amTotal },
  evening: { done: pm, total: pmTotal },
});

const step = (id: string, completed = false) => ({ id, title: id, completed });

describe("diary chip route and progress", () => {
  it("maps the diary pages and falls back for the rest", () => {
    assert.equal(chipRoute("/check-in"), "checkIn");
    assert.equal(chipRoute("/routine"), "routine");
    assert.equal(chipRoute("/progress"), "progress");
    assert.equal(chipRoute("/cabinet"), "other");
    assert.equal(chipRoute(null), "other");
  });

  it("prefers today's steps over the mascot counts", () => {
    const routine = { morning: [step("a", true), step("b")], evening: [step("c")] };
    const mascot = { amDone: 9, amTotal: 9, pmDone: 9, pmTotal: 9 };
    assert.deepEqual(chipProgress(routine, mascot), progress(1, 2, 0, 1));
    assert.deepEqual(chipProgress(undefined, mascot), progress(9, 9, 9, 9));
  });

  it("tells an unknown day apart from an empty one", () => {
    const zero = { amDone: 0, amTotal: 0, pmDone: 0, pmTotal: 0 };
    assert.equal(chipProgress(undefined, zero), null);
    assert.equal(chipProgress({}, null), null);
    assert.deepEqual(chipProgress({ morning: [], evening: [] }, null), progress(0, 0, 0, 0));
  });
});

describe("diary chip speech", () => {
  const say = (route: "checkIn" | "routine" | "progress", p: ChipProgress | null, morningOpen = true, dozing = false) =>
    chipBubble({ route, progress: p, dozing, morningOpen });

  for (const route of ["checkIn", "routine", "progress"] as const) {
    it(`${route} follows the morning and evening steps`, () => {
      assert.deepEqual(say(route, null), { key: `chip.bubble.${route}.hello`, count: 0 });
      assert.deepEqual(say(route, progress(0, 0, 0, 0)), { key: `chip.bubble.${route}.empty`, count: 0 });
      assert.deepEqual(say(route, progress(1, 3, 0, 2)), { key: `chip.bubble.${route}.morning`, count: 2 });
      assert.deepEqual(say(route, progress(3, 3, 0, 2)), { key: "chip.bubble.later", count: 2 });
      assert.deepEqual(say(route, progress(0, 3, 1, 2), false), { key: `chip.bubble.${route}.evening`, count: 1 });
      assert.deepEqual(say(route, progress(0, 3, 2, 2), false), { key: "chip.bubble.missedMorning", count: 3 });
      assert.deepEqual(say(route, progress(3, 3, 2, 2)), { key: `chip.bubble.${route}.done`, count: 0 });
    });

    it(`${route} yields to a dozing Bé Da`, () => {
      assert.deepEqual(say(route, progress(1, 3, 0, 2), true, true), { key: "chip.bubble.dozingPending", count: 4 });
      assert.deepEqual(say(route, progress(3, 3, 2, 2), true, true), { key: "chip.bubble.dozing", count: 0 });
      assert.deepEqual(say(route, null, true, true), { key: "chip.bubble.dozing", count: 0 });
    });
  }

  it("has a Vietnamese and English string for every line, mood and notice", () => {
    const keys = [
      ...CHIP_BUBBLE_KEYS,
      ...["happy", "sparkle", "sleepy", "hug_return", "acne", "normal"].map((mood) => `chip.mood.${chipMood(mood)}`),
      ...["levelUp", "gift", "steps"].map((notice) => `chip.notice.${notice}`),
    ];
    for (const messages of [vi.mascot, en.mascot]) {
      for (const key of keys) {
        const value = key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], messages);
        assert.equal(typeof value, "string", key);
      }
    }
  });

  it("keeps raw English jargon out of the Vietnamese lines", () => {
    const lines = (node: unknown): string[] =>
      typeof node === "string" ? [node] : Object.values(node as Record<string, unknown>).flatMap(lines);
    assert.deepEqual(lines(vi.mascot.chip).filter((line) => /routine|check-?in/i.test(line)), []);
  });
});

describe("diary chip notification dot", () => {
  const unclaimed = { morning: false, evening: false };

  it("counts unfinished steps across both sessions", () => {
    assert.equal(pendingSteps(progress(1, 3, 0, 2)), 4);
    assert.equal(chipNotice({ progress: progress(1, 3, 0, 2), chest: false, levelUp: false }), "steps");
    assert.equal(chipNotice({ progress: progress(3, 3, 2, 2), chest: false, levelUp: false }), null);
    assert.equal(chipNotice({ progress: null, chest: false, levelUp: false }), null);
  });

  it("finds xu waiting until that session's chest is claimed", () => {
    assert.equal(chestWaiting(progress(2, 2, 0, 1), unclaimed), true);
    assert.equal(chestWaiting(progress(2, 2, 0, 1), { morning: true, evening: false }), false);
    assert.equal(chestWaiting(progress(2, 2, 1, 1), { morning: true, evening: false }), true);
    assert.equal(chestWaiting(progress(0, 0, 0, 0), unclaimed), false);
    assert.equal(chestWaiting(progress(2, 2, 0, 1), null), false);
  });

  it("ranks level-up over xu over steps", () => {
    const p = progress(2, 2, 0, 1);
    assert.equal(chipNotice({ progress: p, chest: true, levelUp: true }), "levelUp");
    assert.equal(chipNotice({ progress: p, chest: true, levelUp: false }), "gift");
    assert.equal(chipNotice({ progress: null, chest: false, levelUp: true }), "levelUp");
  });
});

describe("diary chip collapsed preference", () => {
  it("round-trips and survives blocked storage", () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
      removeItem: (key: string) => void values.delete(key),
    };
    assert.equal(readChipCollapsed(storage), false);
    writeChipCollapsed(storage, true);
    assert.equal(values.get(CHIP_COLLAPSED_KEY), "1");
    assert.equal(readChipCollapsed(storage), true);
    writeChipCollapsed(storage, false);
    assert.equal(values.has(CHIP_COLLAPSED_KEY), false);

    const blocked = () => {
      throw new Error("blocked");
    };
    assert.equal(readChipCollapsed({ getItem: blocked }), false);
    assert.doesNotThrow(() => writeChipCollapsed({ setItem: blocked, removeItem: blocked }, true));
  });
});

describe("diary chip popover placement", () => {
  const size = { width: 288, height: 340 };
  const inside = (at: { top: number; left: number }, viewport: { width: number; height: number }) => {
    assert.ok(at.left >= 12 && at.left + size.width <= viewport.width - 12, `left ${at.left}`);
    assert.ok(at.top >= 12 && at.top + size.height <= viewport.height - 12, `top ${at.top}`);
  };

  it("stacks above her on a phone", () => {
    const viewport = { width: 390, height: 844 };
    const at = placePopover({ left: 246, right: 378, top: 462, bottom: 612 }, size, viewport);
    assert.equal(at.side, "above");
    inside(at, viewport);
  });

  it("sits beside her on iPad and desktop", () => {
    for (const [viewport, anchor] of [
      [{ width: 820, height: 1180 }, { left: 668, right: 808, top: 790, bottom: 948 }],
      [{ width: 1280, height: 800 }, { left: 1102, right: 1268, top: 455, bottom: 643 }],
    ] as const) {
      const at = placePopover(anchor, size, viewport);
      assert.equal(at.side, "left");
      assert.ok(at.left + size.width < anchor.left);
      inside(at, viewport);
    }
  });

  it("drops below her when she sits high in the page", () => {
    const viewport = { width: 390, height: 844 };
    const at = placePopover({ left: 298, right: 378, top: 120, bottom: 211 }, size, viewport);
    assert.equal(at.side, "below");
    inside(at, viewport);
  });

  it("stays on screen on a short landscape phone", () => {
    const viewport = { width: 600, height: 380 };
    inside(placePopover({ left: 456, right: 588, top: 0, bottom: 150 }, size, viewport), viewport);
  });
});

describe("diary chip clearance over pinned bottom chrome", () => {
  const corner = { left: 290, right: 390 };
  const saveBar = { left: 0, right: 390, bottom: 0, height: 108 };

  it("rests in the corner when nothing is pinned under it", () => {
    assert.equal(chipClearance([], corner), 0);
    assert.equal(chipClearance([{ ...saveBar, height: 0 }], corner), 0);
    assert.equal(chipClearance([{ left: 16, right: 290, bottom: 128, height: 90 }], corner), 0);
  });

  it("rises to the top of the tallest thing in its column", () => {
    const toast = { left: 0, right: 390, bottom: 12, height: 140.4 };
    assert.equal(chipClearance([saveBar], corner), 108);
    assert.equal(chipClearance([saveBar, toast], corner), 153);
  });
});

describe("diary bubble keeps controls clear", () => {
  const bubble = { left: 180, right: 380, top: 690, bottom: 734 };

  it("notices a control under any part of it", () => {
    assert.equal(coversAny(bubble, [{ left: 300, right: 360, top: 700, bottom: 720 }]), true);
    assert.equal(coversAny(bubble, [{ left: 0, right: 390, top: 730, bottom: 780 }]), true);
  });

  it("ignores neighbours that only touch it, and hidden controls", () => {
    assert.equal(coversAny(bubble, []), false);
    assert.equal(coversAny(bubble, [{ left: 0, right: 180, top: 690, bottom: 734 }]), false);
    assert.equal(coversAny(bubble, [{ left: 0, right: 390, top: 734, bottom: 780 }]), false);
    assert.equal(coversAny(bubble, [{ left: 200, right: 200, top: 700, bottom: 700 }]), false);
  });
});
