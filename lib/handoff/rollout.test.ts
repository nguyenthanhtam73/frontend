import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import {
  HANDOFF_OPT_IN_SCRIPT,
  HANDOFF_TEST_STORAGE_KEY,
  isHandoffGloballyEnabled,
  isHandoffPromptRolloutEnabled,
  readHandoffTestOptIn,
  shouldHideCheckInDailyReminder,
  shouldSuppressInAppNudgesForHandoff,
} from "@/lib/handoff/rollout";

import { installMiniDom } from "../../test/mini-dom";

describe("handoff rollout gate", () => {
  it("defaults to off unless globally enabled at build time", () => {
    assert.equal(isHandoffGloballyEnabled(), process.env.NEXT_PUBLIC_HANDOFF_ENABLED === "true");
    if (!isHandoffGloballyEnabled()) {
      assert.equal(isHandoffPromptRolloutEnabled(), false);
      assert.equal(shouldSuppressInAppNudgesForHandoff(), false);
    }
  });

  it("persists opt-in from the query param script", () => {
    installMiniDom("?handoff_test=1");
    new Function("window", HANDOFF_OPT_IN_SCRIPT)(globalThis);
    assert.equal(localStorage.getItem(HANDOFF_TEST_STORAGE_KEY), "1");
    assert.equal(readHandoffTestOptIn(), true);

    Object.assign(globalThis.location, { search: "?handoff_test=0" });
    new Function("window", HANDOFF_OPT_IN_SCRIPT)(globalThis);
    assert.equal(localStorage.getItem(HANDOFF_TEST_STORAGE_KEY), null);
  });

  it("only suppresses in-app push and install nags when the gate is on", () => {
    if (isHandoffGloballyEnabled()) return;
    installMiniDom();
    localStorage.removeItem(HANDOFF_TEST_STORAGE_KEY);
    assert.equal(shouldSuppressInAppNudgesForHandoff(), false);
    localStorage.setItem(HANDOFF_TEST_STORAGE_KEY, "1");
    assert.equal(shouldSuppressInAppNudgesForHandoff(), true);
  });

  it("hides the check-in reminder only in-app while rollout is on", () => {
    assert.equal(shouldHideCheckInDailyReminder(true, false), false);
    assert.equal(shouldHideCheckInDailyReminder(true, true), true);
    assert.equal(shouldHideCheckInDailyReminder(false, true), false);
  });

  it("ships the opt-in script before the handoff token stripper", () => {
    const layout = fs.readFileSync(
      path.join(path.dirname(fileURLToPath(import.meta.url)), "../../app/[locale]/layout.tsx"),
      "utf8",
    );
    const opt = layout.indexOf("HANDOFF_OPT_IN_SCRIPT");
    const cap = layout.indexOf("HANDOFF_CAPTURE_SCRIPT");
    assert.ok(opt > 0 && cap > opt);
  });
});
