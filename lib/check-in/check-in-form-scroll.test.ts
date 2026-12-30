import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createScrollGeneration,
  onSignedInSubmitFailed,
  scheduleSubmitErrorBannerScroll,
  scrollYBelowHeader,
} from "./check-in-form-scroll";

describe("check-in submit error scroll", () => {
  it("cancels stale feedback scroll tokens when bumped", () => {
    const gen = createScrollGeneration();
    const t1 = gen.bump();
    assert.equal(gen.isCurrent(t1), true);
    gen.bump();
    assert.equal(gen.isCurrent(t1), false);
  });

  it("onSignedInSubmitFailed scrolls the banner and cancels feedback scroll", () => {
    let errorScrolls = 0;
    let cancelled = 0;
    onSignedInSubmitFailed({
      cancelPendingFeedbackScroll: () => {
        cancelled += 1;
      },
      scrollSubmitErrorBanner: () => {
        errorScrolls += 1;
      },
    });
    assert.equal(cancelled, 1);
    assert.equal(errorScrolls, 1);
  });

  it("computes scroll position below the header inset", () => {
    assert.equal(scrollYBelowHeader(500, 120, 64, 8), 548);
    assert.equal(scrollYBelowHeader(0, 40, 64, 8), 0);
  });

  it("scheduleSubmitErrorBannerScroll cancel before 150ms does not scroll", () => {
    const prevWindow = globalThis.window;
    const prevDocument = globalThis.document;
    const prevGetComputedStyle = globalThis.getComputedStyle;
    const prevSetTimeout = globalThis.setTimeout;
    const prevClearTimeout = globalThis.clearTimeout;
    const prevRequestAnimationFrame = globalThis.requestAnimationFrame;
    const prevCancelAnimationFrame = globalThis.cancelAnimationFrame;

    let scrollToCalls = 0;
    const timeoutCallbacks = new Map<number, () => void>();
    let nextTimeoutId = 1;
  const rafCallbacks = new Map<number, FrameRequestCallback>();
  let nextRafId = 1;

    globalThis.window = {
      scrollY: 0,
      scrollTo() {
        scrollToCalls += 1;
      },
      setTimeout(fn: () => void, _ms: number) {
        const id = nextTimeoutId++;
        timeoutCallbacks.set(id, fn);
        return id;
      },
      clearTimeout(id: number) {
        timeoutCallbacks.delete(id);
      },
      requestAnimationFrame(fn: FrameRequestCallback) {
        const id = nextRafId++;
        rafCallbacks.set(id, fn);
        return id;
      },
      cancelAnimationFrame(id: number) {
        rafCallbacks.delete(id);
      },
    } as unknown as Window & typeof globalThis;

    globalThis.document = {
      querySelectorAll: () => [],
    } as unknown as Document;

    globalThis.getComputedStyle = (() =>
      ({ position: "static" }) as unknown as CSSStyleDeclaration) as typeof getComputedStyle;

    const win = globalThis.window as Window & {
      setTimeout: typeof setTimeout;
      clearTimeout: typeof clearTimeout;
      requestAnimationFrame: typeof requestAnimationFrame;
      cancelAnimationFrame: typeof cancelAnimationFrame;
    };
    globalThis.setTimeout = win.setTimeout.bind(win);
    globalThis.clearTimeout = win.clearTimeout.bind(win);
    globalThis.requestAnimationFrame = win.requestAnimationFrame.bind(win);
    globalThis.cancelAnimationFrame = win.cancelAnimationFrame.bind(win);

    const errorEl = {
      getBoundingClientRect: () => ({ top: 80, height: 40, bottom: 120 }),
    } as unknown as HTMLElement;

    try {
      const cancel = scheduleSubmitErrorBannerScroll(() => errorEl);
      cancel();
      for (const fn of timeoutCallbacks.values()) fn();
      for (const fn of rafCallbacks.values()) fn(0);
      assert.equal(scrollToCalls, 0);
    } finally {
      globalThis.window = prevWindow;
      globalThis.document = prevDocument;
      globalThis.getComputedStyle = prevGetComputedStyle;
      globalThis.setTimeout = prevSetTimeout;
      globalThis.clearTimeout = prevClearTimeout;
      globalThis.requestAnimationFrame = prevRequestAnimationFrame;
      globalThis.cancelAnimationFrame = prevCancelAnimationFrame;
    }
  });
});