import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createScrollGeneration,
  onSignedInSubmitFailed,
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
});