import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  biggestFunnelDropStepIndex,
  formatFunnelPercentOneDecimal,
  funnelStepLossPct,
  parseAdminNewUserFunnel,
  pctOfSignups,
} from "@/lib/admin/new-user-funnel";
import type { AdminNewUserFunnelStep } from "@/lib/types/admin-new-user-funnel";

function step(
  partial: Partial<AdminNewUserFunnelStep> & Pick<AdminNewUserFunnelStep, "key" | "count">,
): AdminNewUserFunnelStep {
  return {
    label_vi: partial.key,
    pct_from_previous: undefined,
    ...partial,
  };
}

const viFormatNumber = (value: number, options?: Intl.NumberFormatOptions) =>
  new Intl.NumberFormat("vi-VN", options).format(value);

describe("new-user funnel drop helpers", () => {
  it("formats funnel percents with one comma decimal and a percent sign", () => {
    assert.equal(formatFunnelPercentOneDecimal(viFormatNumber, 61.9), "61,9%");
    assert.equal(formatFunnelPercentOneDecimal(viFormatNumber, 43.3), "43,3%");
  });
  it("computes loss as 100 minus retention from the previous step", () => {
    assert.equal(funnelStepLossPct(step({ key: "a", count: 1, pct_from_previous: 70 })), 30);
    assert.equal(funnelStepLossPct(step({ key: "b", count: 1 })), null);
  });

  it("picks the earliest step when tie for biggest drop", () => {
    const steps: AdminNewUserFunnelStep[] = [
      step({ key: "signed_up", count: 100 }),
      step({ key: "onboarding_complete", count: 50, pct_from_previous: 50 }),
      step({ key: "first_checkin", count: 25, pct_from_previous: 50 }),
      step({ key: "second_checkin", count: 20, pct_from_previous: 80 }),
    ];
    assert.equal(biggestFunnelDropStepIndex(steps), 1);
  });

  it("returns null when there are zero signups or no comparable steps", () => {
    const empty: AdminNewUserFunnelStep[] = [
      step({ key: "signed_up", count: 0 }),
      step({ key: "onboarding_complete", count: 0 }),
    ];
    assert.equal(biggestFunnelDropStepIndex(empty), null);
    assert.equal(pctOfSignups(0, 0), null);
  });

  it("ignores steps with zero on the previous step", () => {
    const steps: AdminNewUserFunnelStep[] = [
      step({ key: "signed_up", count: 0 }),
      step({ key: "onboarding_complete", count: 5 }),
      step({ key: "first_checkin", count: 2, pct_from_previous: 40 }),
    ];
    assert.equal(biggestFunnelDropStepIndex(steps), 2);
  });

  it("parses backend funnel JSON with exact field names", () => {
    const parsed = parseAdminNewUserFunnel({
      days: 14,
      timezone: "Asia/Ho_Chi_Minh",
      as_of: "2026-01-01T00:00:00Z",
      cohort: 10,
      excluded: { test: 1, staff: 2 },
      onboarding_skipped: 3,
      matured_for_second: 8,
      steps: [
        { key: "signed_up", label_vi: "Đăng ký", count: 10 },
        {
          key: "onboarding_complete",
          label_vi: "Xong phần giới thiệu",
          count: 8,
          pct_from_previous: 80,
        },
      ],
      by_source: [
        {
          source: "facebook",
          steps: [{ key: "signed_up", label_vi: "Đăng ký", count: 4 }],
        },
      ],
    });
    assert.equal(parsed.cohort, 10);
    assert.equal(parsed.excluded.staff, 2);
    assert.equal(parsed.steps[1]?.pct_from_previous, 80);
    assert.equal(parsed.by_source[0]?.source, "facebook");
  });
});