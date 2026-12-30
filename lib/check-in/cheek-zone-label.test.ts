import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  applyCheekSideUnknownZoneLabels,
  CHEEK_UNKNOWN_LABEL_KEY,
  visibleZoneNotes,
  type VisibleZoneNote,
} from "./coach-detail-view";

const labels = {
  zoneLeftCheek: "Má trái",
  zoneRightCheek: "Má phải",
  zoneForehead: "Trán",
};

describe("cheek_side_known zone labels", () => {
  it("keeps left/right labels when cheek_side_known is true", () => {
    const notes = visibleZoneNotes(
      [
        { zone: "left_cheek", note: "Trông giống vài nốt nhỏ.", severity: "mild" },
        { zone: "right_cheek", note: "Hơi đỏ.", severity: "mild" },
      ],
      labels,
      { cheekSideKnown: true },
    );
    assert.equal(notes[0]?.labelKey, "zoneLeftCheek");
    assert.equal(notes[1]?.labelKey, "zoneRightCheek");
  });

  it("keeps left/right labels when cheek_side_known is omitted", () => {
    const notes = visibleZoneNotes(
      [{ zone: "left_cheek", note: "Trông giống vài nốt nhỏ.", severity: "mild" }],
      labels,
    );
    assert.equal(notes[0]?.labelKey, "zoneLeftCheek");
  });

  it("uses cheek area for a single cheek card when false", () => {
    const notes = visibleZoneNotes(
      [
        { zone: "forehead", note: "Da mịn màng.", severity: "mild" },
        { zone: "left_cheek", note: "Vùng má trông giống vài nốt nhỏ.", severity: "mild" },
      ],
      labels,
      { cheekSideKnown: false },
    );
    assert.equal(notes[0]?.labelKey, "zoneForehead");
    assert.equal(notes[1]?.labelKey, CHEEK_UNKNOWN_LABEL_KEY.area);
  });

  it("uses one cheek / the other cheek for a pair when false", () => {
    const notes = visibleZoneNotes(
      [
        { zone: "left_cheek", note: "Một bên má có vài nốt nhỏ.", severity: "mild" },
        { zone: "right_cheek", note: "Bên còn lại hơi đỏ.", severity: "moderate" },
      ],
      labels,
      { cheekSideKnown: false },
    );
    assert.equal(notes[0]?.labelKey, CHEEK_UNKNOWN_LABEL_KEY.one);
    assert.equal(notes[1]?.labelKey, CHEEK_UNKNOWN_LABEL_KEY.other);
  });

  it("applyCheekSideUnknownZoneLabels only runs for explicit false", () => {
    const notes: VisibleZoneNote[] = [
      {
        zone: "right_cheek",
        note: "Hơi đỏ.",
        labelKey: "zoneRightCheek",
        severityKey: null,
      },
    ];
    applyCheekSideUnknownZoneLabels(notes, undefined);
    assert.equal(notes[0]?.labelKey, "zoneRightCheek");
    applyCheekSideUnknownZoneLabels(notes, true);
    assert.equal(notes[0]?.labelKey, "zoneRightCheek");
    applyCheekSideUnknownZoneLabels(notes, false);
    assert.equal(notes[0]?.labelKey, CHEEK_UNKNOWN_LABEL_KEY.area);
  });
});