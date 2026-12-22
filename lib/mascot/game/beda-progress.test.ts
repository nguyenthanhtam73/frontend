import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  bedaProgressContentView,
  defaultBeforeAfterPhotos,
  flattenProgressPhotos,
  progressOverallSeries,
} from "@/lib/mascot/game/beda-progress";
import type { ProgressEntryDTO } from "@/lib/types/progress";

const entry = (id: string, date: string, urls: string[], overall?: number): ProgressEntryDTO => ({
  id,
  check_date: date,
  created_at: `${date}T00:00:00Z`,
  image_urls: urls,
  status: "completed",
  gauges: overall == null ? undefined : { overall },
});

describe("bedaProgress helpers", () => {
  it("flattens photos and picks oldest/newest defaults", () => {
    const entries = [
      entry("new", "2026-05-20", ["/a.jpg"], 0.7),
      entry("old", "2026-05-01", ["/b.jpg"], 0.5),
    ];
    const flat = flattenProgressPhotos(entries);
    assert.equal(flat.length, 2);
    const pair = defaultBeforeAfterPhotos(flat);
    assert.equal(pair.after?.entryId, "new");
    assert.equal(pair.before?.entryId, "old");
  });

  it("classifies content views from photo count", () => {
    assert.equal(bedaProgressContentView(0), "empty");
    assert.equal(bedaProgressContentView(1), "single");
    assert.equal(bedaProgressContentView(2), "compare");
  });

  it("builds overall series oldest to newest", () => {
    const series = progressOverallSeries([
      entry("new", "2026-05-20", [], 0.8),
      entry("old", "2026-05-01", [], 0.4),
    ]);
    assert.deepEqual(series, [0.4, 0.8]);
  });
});