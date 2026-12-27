import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  CHIP_BUBBLE_KEYS,
  chestWaiting,
  chipBubble,
  chipClearance,
  chipMood,
  chipNotice,
  chipProgress,
  chipRoute,
  coversAny,
  dayCount,
  hidesFloatingBeDa,
  pendingSteps,
  placePopover,
  type ChipProgress,
  type PopoverPlacement,
} from "@/lib/mascot/diary-chip";
import en from "../../messages/en.json";
import vi from "../../messages/vi.json";

const progress = (am: number, amTotal: number, pm: number, pmTotal: number): ChipProgress => ({
  morning: { done: am, total: amTotal },
  evening: { done: pm, total: pmTotal },
});

const step = (id: string, completed = false) => ({ id, title: id, completed });

describe("where the floating Bé Da shows", () => {
  it("stays off her room, the skin check camera, onboarding, auth, and dev screens", () => {
    for (const path of [
      "/be-da",
      "/be-da/phong/DA7K2M",
      "/goc-binh-yen/game",
      "/goc-binh-yen/gioi-thieu",
      "/check-in",
      "/onboarding",
      "/onboarding/coach-welcome",
      "/login",
      "/register",
      "/dev/phong",
    ]) {
      assert.equal(hidesFloatingBeDa(path), true, path);
    }
  });

  it("shows on the signed-in app pages", () => {
    for (const path of [
      "/routine",
      "/progress",
      "/cabinet",
      "/wardrobe",
      "/settings",
      "/me/memory",
      "/feedback",
      "/admin/users",
    ]) {
      assert.equal(hidesFloatingBeDa(path), false, path);
    }
  });
});

describe("diary chip route and progress", () => {
  it("maps the diary pages and falls back for the rest", () => {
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

  it("adds both sessions up for the badge", () => {
    assert.deepEqual(dayCount(progress(1, 4, 0, 2)), { done: 1, total: 6 });
    assert.deepEqual(dayCount(progress(4, 4, 2, 2)), { done: 6, total: 6 });
    assert.equal(dayCount(progress(0, 0, 0, 0)), null);
    assert.equal(dayCount(null), null);
  });
});

describe("diary chip speech", () => {
  const say = (route: "routine" | "progress" | "other", p: ChipProgress | null, morningOpen = true, dozing = false) =>
    chipBubble({ route, progress: p, dozing, morningOpen });

  for (const route of ["routine", "progress", "other"] as const) {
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

describe("diary chip popover placement", () => {
  const size = { width: 336, height: 440 };
  const dock = (viewport: { width: number; height: number }, width: number, height: number, lift = 12) => ({
    left: viewport.width - 12 - width,
    right: viewport.width - 12,
    top: viewport.height - lift - height,
    bottom: viewport.height - lift,
  });
  const above = (at: PopoverPlacement) => {
    assert.equal(at.side, "above");
    return at as Extract<PopoverPlacement, { side: "above" }>;
  };

  it("sits above her with the tail over her on phones and desktop", () => {
    for (const [viewport, width, height] of [
      [{ width: 390, height: 844 }, 88, 122],
      [{ width: 1280, height: 900 }, 156, 199],
    ] as const) {
      const anchor = dock(viewport, width, height);
      const at = above(placePopover(anchor, size, viewport));
      assert.equal(at.left + size.width, anchor.right);
      assert.equal(at.bottom, viewport.height - anchor.top + 14);
      assert.equal(at.left + at.tail, (anchor.left + anchor.right) / 2);
      assert.ok(viewport.height - at.bottom - size.height >= 12);
    }
  });

  it("follows her up when a bottom bar lifts her", () => {
    const viewport = { width: 390, height: 844 };
    const at = above(placePopover(dock(viewport, 88, 122, 120), size, viewport));
    assert.equal(at.bottom, 120 + 122 + 14);
    assert.equal(at.maxHeight, viewport.height - 120 - 122 - 14 - 12);
  });

  it("scrolls above her when most of it fits", () => {
    const viewport = { width: 390, height: 560 };
    const at = above(placePopover(dock(viewport, 88, 122), size, viewport));
    assert.equal(at.maxHeight, 560 - 12 - 122 - 14 - 12);
  });

  it("moves beside her on a short landscape screen", () => {
    const viewport = { width: 844, height: 390 };
    const anchor = dock(viewport, 88, 122);
    const at = placePopover(anchor, size, viewport);
    assert.equal(at.side, "left");
    assert.ok(at.left + size.width < anchor.left);
    assert.equal(at.maxHeight, 390 - 24);
    assert.ok(at.side === "left" && at.top === 12);
  });

  it("covers her when there is no room above or beside", () => {
    const viewport = { width: 390, height: 380 };
    const at = placePopover(dock(viewport, 88, 122), size, viewport);
    assert.equal(at.side, "cover");
    assert.ok(at.left >= 12 && at.left + size.width <= 390 - 12);
    assert.equal(at.maxHeight, 380 - 24);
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
