import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildCheckInPageViewPayload } from "@/lib/check-in/check-in-page-view-analytics";

const base = {
  privacyHydrated: true,
  authResolved: true,
  skipFaceCapture: false,
};

describe("buildCheckInPageViewPayload", () => {
  it("waits for privacy, auth, and signed-in streak before sending", () => {
    assert.equal(
      buildCheckInPageViewPayload({
        ...base,
        privacyHydrated: false,
        signedIn: true,
        streakReady: true,
        streak: { current_streak: 1 },
      }),
      null,
    );
    assert.equal(
      buildCheckInPageViewPayload({
        ...base,
        authResolved: false,
        signedIn: true,
        streakReady: true,
        streak: { current_streak: 1 },
      }),
      null,
    );
    assert.equal(
      buildCheckInPageViewPayload({
        ...base,
        signedIn: true,
        streakReady: false,
        streak: undefined,
      }),
      null,
    );
  });

  it("signed-in with streak ready sends signed_in true and never_checked_in false", () => {
    const payload = buildCheckInPageViewPayload({
      ...base,
      signedIn: true,
      streakReady: true,
      streak: { current_streak: 2, last_check_in_date: "2026-12-01" },
    });
    assert.ok(payload);
    assert.equal(payload.signed_in, true);
    assert.equal(payload.never_checked_in, false);
  });

  it("guest after auth resolved sends signed_in false without waiting on streak", () => {
    const payload = buildCheckInPageViewPayload({
      ...base,
      signedIn: false,
      streakReady: true,
      streak: undefined,
    });
    assert.ok(payload);
    assert.equal(payload.signed_in, false);
    assert.equal(payload.never_checked_in, true);
  });
});