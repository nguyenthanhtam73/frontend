import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  addCalendarMonths,
  computeShelfLife,
  daysBetween,
  formatDayMonthYear,
  parseCivilDate,
  remainingCopy,
} from "@/lib/cabinet/shelf-life";

const TODAY = "2026-12-25";

describe("calendar date math", () => {
  it("clamps to the end of a shorter month", () => {
    assert.equal(addCalendarMonths("2026-01-31", 1), "2026-02-28");
    assert.equal(addCalendarMonths("2028-01-31", 1), "2028-02-29");
    assert.equal(addCalendarMonths("2026-03-31", 1), "2026-04-30");
    assert.equal(addCalendarMonths("2026-08-31", 6), "2027-02-28");
  });

  it("handles leap days, year rollover and going backwards", () => {
    assert.equal(addCalendarMonths("2028-02-29", 12), "2029-02-28");
    assert.equal(addCalendarMonths("2028-02-29", 48), "2032-02-29");
    assert.equal(addCalendarMonths("2026-11-15", 3), "2027-02-15");
    assert.equal(addCalendarMonths("2027-01-15", -3), "2026-10-15");
    assert.equal(addCalendarMonths("2026-03-31", -1), "2026-02-28");
  });

  it("counts whole days with no timezone or DST drift", () => {
    assert.equal(daysBetween("2028-02-28", "2028-03-01"), 2);
    assert.equal(daysBetween("2026-03-01", "2026-04-01"), 31);
    assert.equal(daysBetween("2026-12-25", "2026-12-20"), -5);
    const before = process.env.TZ;
    try {
      for (const zone of ["Pacific/Kiritimati", "America/Los_Angeles"]) {
        process.env.TZ = zone;
        assert.equal(daysBetween("2026-03-07", "2026-03-09"), 2, zone);
        assert.equal(addCalendarMonths("2026-01-31", 1), "2026-02-28", zone);
      }
    } finally {
      if (before === undefined) delete process.env.TZ;
      else process.env.TZ = before;
    }
  });

  it("rejects impossible dates and formats DD/MM/YYYY", () => {
    assert.equal(parseCivilDate("2026-02-29"), null);
    assert.equal(parseCivilDate("2026-13-01"), null);
    assert.equal(parseCivilDate("2026-1-1"), null);
    assert.equal(addCalendarMonths("nope", 1), null);
    assert.equal(formatDayMonthYear("2026-03-05"), "05/03/2026");
  });
});

describe("computeShelfLife", () => {
  it("stays fresh with more than 30 days left, in months once long", () => {
    const life = computeShelfLife({ opened_at: "2026-11-25", pao_months: 6 }, TODAY);
    assert.equal(life.status, "fresh");
    assert.equal(life.paoDeadline, "2027-05-25");
    assert.equal(life.daysUsed, 30);
    assert.equal(life.daysRemaining, 151);
    assert.deepEqual(remainingCopy(life), { key: "shelf.remainingMonths", values: { months: 5 } });
    assert.ok(life.remainingRatio! > 0.8 && life.remainingRatio! < 0.9);
  });

  it("reads in days under two months", () => {
    const life = computeShelfLife({ expires_at: "2027-02-05" }, TODAY);
    assert.equal(life.status, "fresh");
    assert.deepEqual(remainingCopy(life), { key: "shelf.remainingDays", values: { days: 42 } });
  });

  it("is running out from 30 days down to 1", () => {
    assert.equal(computeShelfLife({ expires_at: "2027-01-25" }, TODAY).status, "fresh");
    for (const [expires_at, days] of [
      ["2027-01-24", 30],
      ["2027-01-06", 12],
      ["2026-12-26", 1],
    ] as const) {
      const life = computeShelfLife({ expires_at }, TODAY);
      assert.equal(life.status, "soon", expires_at);
      assert.deepEqual(remainingCopy(life), { key: "shelf.soon", values: { days } });
    }
  });

  it("is past due at 0 days and below, worded by which limit was hit", () => {
    const today = computeShelfLife({ expires_at: TODAY }, TODAY);
    assert.equal(today.status, "expired");
    assert.deepEqual(remainingCopy(today), { key: "shelf.dueToday" });

    const opened = computeShelfLife({ opened_at: "2026-06-17", pao_months: 6 }, TODAY);
    assert.equal(opened.status, "expired");
    assert.equal(opened.remainingRatio, 0);
    assert.deepEqual(remainingCopy(opened), { key: "shelf.overdueOpened", values: { days: 8 } });

    const printed = computeShelfLife({ expires_at: "2026-12-22" }, TODAY);
    assert.deepEqual(remainingCopy(printed), { key: "shelf.overduePrinted", values: { days: 3 } });
  });

  it("uses whichever comes first, the opened limit or the printed date", () => {
    const printedFirst = computeShelfLife(
      { opened_at: "2026-12-01", pao_months: 12, expires_at: "2027-01-10" },
      TODAY,
    );
    assert.equal(printedFirst.deadline, "2027-01-10");
    assert.equal(printedFirst.deadlineSource, "printed");
    assert.equal(printedFirst.status, "soon");

    const openedFirst = computeShelfLife(
      { opened_at: "2026-12-01", pao_months: 3, expires_at: "2028-01-01" },
      TODAY,
    );
    assert.equal(openedFirst.deadline, "2027-03-01");
    assert.equal(openedFirst.deadlineSource, "pao");
  });

  it("clamps the opened limit at month end", () => {
    const life = computeShelfLife({ opened_at: "2026-08-31", pao_months: 6 }, TODAY);
    assert.equal(life.deadline, "2027-02-28");
  });

  it("only counts days used when there is nothing to count down to", () => {
    const life = computeShelfLife({ opened_at: "2026-12-15" }, TODAY);
    assert.equal(life.status, "opened");
    assert.equal(life.daysUsed, 10);
    assert.equal(life.deadline, null);
    assert.equal(remainingCopy(life), null);
  });

  it("is untracked without an opened or printed date", () => {
    assert.equal(computeShelfLife({}, TODAY).status, "untracked");
    assert.equal(computeShelfLife({ pao_months: 12 }, TODAY).status, "untracked");
    assert.equal(computeShelfLife({ opened_at: "bad", expires_at: "" }, TODAY).status, "untracked");
  });

  it("ignores an out-of-range month count and a future opened date", () => {
    assert.equal(computeShelfLife({ opened_at: "2026-12-01", pao_months: 61 }, TODAY).status, "opened");
    assert.equal(computeShelfLife({ opened_at: "2027-01-05" }, TODAY).daysUsed, 0);
  });
});
