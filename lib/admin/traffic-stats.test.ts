import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  ingredientLabel,
  isTrafficEmpty,
  parseAdminTrafficStats,
  signupRate,
} from "./traffic-stats";

const empty = {
  days: 7,
  from: "2026-12-23",
  to: "2026-12-29",
  timezone: "Asia/Ho_Chi_Minh",
  totals: {
    visits: 0,
    signups: 0,
    guide_views: 0,
    tool_uses_free: 0,
    tool_uses_ai: 0,
    signup_cta_clicks: 0,
  },
  by_source: [{ source_group: "google", visits: 0, signups: 0 }],
  top_landing_pages: [],
  top_ingredient_pairs: [],
  as_of: "2026-12-29T15:51:08Z",
};

describe("admin traffic stats", () => {
  it("has no signup rate for unknown or for a source without visits", () => {
    assert.equal(signupRate({ source_group: "google", visits: 8, signups: 2 }), 0.25);
    assert.equal(signupRate({ source_group: "social", visits: 3, signups: 0 }), 0);
    assert.equal(signupRate({ source_group: "unknown", visits: 4, signups: 2 }), null);
    assert.equal(signupRate({ source_group: "direct", visits: 0, signups: 1 }), null);
    assert.equal(signupRate({ source_group: "android", visits: 0, signups: 3 }), null);
  });

  it("names ingredients per locale and keeps an id it does not know", () => {
    assert.equal(ingredientLabel("spf", "vi"), "Chống nắng");
    assert.equal(ingredientLabel("spf", "en"), "Sunscreen");
    assert.equal(ingredientLabel("pha", "vi"), "pha");
  });

  it("treats signups alone as data", () => {
    const stats = parseAdminTrafficStats(empty);
    assert.equal(isTrafficEmpty(stats), true);
    assert.equal(isTrafficEmpty({ ...stats, totals: { ...stats.totals, signups: 1 } }), false);
  });

  it("rejects a response it cannot draw", () => {
    for (const bad of [
      undefined,
      {},
      { ...empty, totals: null },
      { ...empty, by_source: null },
      { ...empty, top_landing_pages: [{ landing_path: "/", visits: "1", signups: 0 }] },
      { ...empty, top_ingredient_pairs: [null] },
      { ...empty, from: "yesterday" },
      { ...empty, as_of: "" },
    ]) {
      assert.throws(() => parseAdminTrafficStats(bad), /invalid_response/);
    }
  });
});
