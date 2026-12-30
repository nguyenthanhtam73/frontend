import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { heatLevel, parseAdminRetentionStats, retentionValue } from "./retention-stats";

const window = (day: number, patch: object = {}) => ({
  day,
  eligible: 5,
  returned: 1,
  rate_pct: 20,
  returned_within: 3,
  within_rate_pct: 60,
  complete: true,
  ...patch,
});
const windows = [1, 7, 14, 30].map((day) => window(day));

const stats = {
  as_of: "2026-12-29T22:38:36.338826384Z",
  accounts: { included: 5, excluded_test: 1, excluded_staff: 1 },
  overall: windows,
  by_source: [{ source_group: "google", accounts: 5, windows }],
  weekly_cohorts: [{ week_start: "2026-12-21", week_end: "2026-12-27", accounts: 5, windows }],
};

describe("admin retention stats", () => {
  it("picks the exact-day or the within-window numbers", () => {
    assert.deepEqual(retentionValue(windows, 7, "exact"), {
      returned: 1,
      eligible: 5,
      rate: 20,
      partial: false,
    });
    assert.deepEqual(retentionValue(windows, 7, "within"), {
      returned: 3,
      eligible: 5,
      rate: 60,
      partial: false,
    });
  });

  it("keeps «nobody yet» apart from zero and from a partial group", () => {
    const none = window(30, {
      eligible: 0,
      returned: 0,
      rate_pct: null,
      returned_within: 0,
      within_rate_pct: null,
      complete: false,
    });
    assert.deepEqual(retentionValue([none], 30, "exact"), {
      returned: 0,
      eligible: 0,
      rate: null,
      partial: false,
    });
    const zero = window(1, { returned: 0, rate_pct: 0, complete: false });
    assert.deepEqual(retentionValue([zero], 1, "exact"), {
      returned: 0,
      eligible: 5,
      rate: 0,
      partial: true,
    });
  });

  it("shades zero apart from a small rate", () => {
    assert.deepEqual([0, 0.5, 10, 20, 35, 60, 100].map(heatLevel), [0, 1, 2, 3, 4, 5, 5]);
  });

  it("accepts the contract and rejects a response it cannot draw", () => {
    assert.equal(parseAdminRetentionStats(stats).accounts.included, 5);
    for (const bad of [
      undefined,
      {},
      { ...stats, as_of: "" },
      { ...stats, accounts: null },
      { ...stats, overall: windows.slice(0, 3) },
      { ...stats, overall: [...windows.slice(0, 3), window(30, { rate_pct: "20" })] },
      { ...stats, by_source: [null] },
      { ...stats, by_source: [{ source_group: "google", accounts: 5 }] },
      { ...stats, weekly_cohorts: null },
      { ...stats, weekly_cohorts: [{ ...stats.weekly_cohorts[0], week_start: "last week" }] },
    ]) {
      assert.throws(() => parseAdminRetentionStats(bad), /invalid_response/);
    }
  });
});
