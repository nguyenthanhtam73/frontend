import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  CHEEK_UNKNOWN_LABEL_KEY,
  reorderCheekSideUnknownDrafts,
  stripCheekUnknownNotePrefixes,
  unknownCheekLabelKey,
  visibleZoneNotes,
} from "./coach-detail-view";

const displayLabelsVi = {
  zoneLeftCheek: "Má trái",
  zoneRightCheek: "Má phải",
  zoneForehead: "Trán",
  zoneCheekArea: "Vùng má",
  zoneCheekOne: "Một bên má",
  zoneCheekOther: "Bên còn lại",
  zoneCheekBoth: "Hai bên má",
};

const displayLabelsEn = {
  ...displayLabelsVi,
  zoneCheekArea: "Cheek area",
  zoneCheekOne: "One cheek",
  zoneCheekOther: "The other cheek",
  zoneCheekBoth: "Both cheeks",
};

describe("cheek_side_known zone labels", () => {
  it("keeps left/right labels when cheek_side_known is true", () => {
    const notes = visibleZoneNotes(
      [
        { zone: "left_cheek", note: "Trông giống vài nốt nhỏ.", severity: "mild" },
        { zone: "right_cheek", note: "Hơi đỏ.", severity: "mild" },
      ],
      displayLabelsVi,
      { cheekSideKnown: true },
    );
    assert.equal(notes[0]?.labelKey, "zoneLeftCheek");
    assert.equal(notes[1]?.labelKey, "zoneRightCheek");
  });

  it("keeps left/right labels when cheek_side_known is omitted", () => {
    const notes = visibleZoneNotes(
      [{ zone: "left_cheek", note: "Trông giống vài nốt nhỏ.", severity: "mild" }],
      displayLabelsVi,
    );
    assert.equal(notes[0]?.labelKey, "zoneLeftCheek");
  });

  it("uses cheek area for a single cheek card when false", () => {
    const notes = visibleZoneNotes(
      [
        { zone: "forehead", note: "Da mịn màng.", severity: "mild" },
        { zone: "left_cheek", note: "Vùng má trông giống vài nốt nhỏ.", severity: "mild" },
      ],
      displayLabelsVi,
      { cheekSideKnown: false },
    );
    assert.equal(notes[0]?.labelKey, "zoneForehead");
    assert.equal(notes[1]?.labelKey, CHEEK_UNKNOWN_LABEL_KEY.area);
    assert.equal(notes[1]?.note, "Trông giống vài nốt nhỏ.");
  });

  it("labels by zone key and reorders when right_cheek is first", () => {
    const notes = visibleZoneNotes(
      [
        { zone: "forehead", note: "Da mịn.", severity: "mild" },
        { zone: "right_cheek", note: "Bên còn lại hơi đỏ.", severity: "moderate" },
        { zone: "left_cheek", note: "Một bên má có vài nốt nhỏ.", severity: "mild" },
      ],
      displayLabelsVi,
      { cheekSideKnown: false },
    );
    assert.equal(notes[1]?.zone, "left_cheek");
    assert.equal(notes[2]?.zone, "right_cheek");
    assert.equal(notes[1]?.labelKey, CHEEK_UNKNOWN_LABEL_KEY.one);
    assert.equal(notes[2]?.labelKey, CHEEK_UNKNOWN_LABEL_KEY.other);
    assert.equal(notes[1]?.note, "Có vài nốt nhỏ.");
    assert.equal(notes[2]?.note, "Hơi đỏ.");
  });

  it("uses one cheek / the other cheek for a pair when false", () => {
    const notes = visibleZoneNotes(
      [
        { zone: "left_cheek", note: "Một bên má có vài nốt nhỏ.", severity: "mild" },
        { zone: "right_cheek", note: "Bên còn lại hơi đỏ.", severity: "moderate" },
      ],
      displayLabelsVi,
      { cheekSideKnown: false },
    );
    assert.equal(notes[0]?.labelKey, CHEEK_UNKNOWN_LABEL_KEY.one);
    assert.equal(notes[1]?.labelKey, CHEEK_UNKNOWN_LABEL_KEY.other);
    assert.equal(notes[0]?.note, "Có vài nốt nhỏ.");
    assert.equal(notes[1]?.note, "Hơi đỏ.");
  });

  it("strips EN generic cheek prefixes from notes", () => {
    const notes = visibleZoneNotes(
      [
        { zone: "left_cheek", note: "One cheek has a few spots.", severity: "mild" },
        { zone: "right_cheek", note: "The other looks a bit red.", severity: "moderate" },
      ],
      displayLabelsEn,
      { cheekSideKnown: false },
    );
    assert.equal(notes[0]?.note, "Has a few spots.");
    assert.equal(notes[1]?.note, "Looks a bit red.");
  });

  it("merges both Vùng má fallback notes into one Hai bên má card", () => {
    const notes = visibleZoneNotes(
      [
        { zone: "left_cheek", note: "Vùng má có vài nốt.", severity: "mild" },
        { zone: "right_cheek", note: "Vùng má hơi đỏ.", severity: "moderate" },
      ],
      displayLabelsVi,
      { cheekSideKnown: false },
    );
    assert.equal(notes.length, 1);
    assert.equal(notes[0]?.labelKey, CHEEK_UNKNOWN_LABEL_KEY.both);
    assert.equal(notes[0]?.note, "Có vài nốt. Hơi đỏ.");
  });

  it("merge card uses one sentence when both stripped notes match", () => {
    const notes = visibleZoneNotes(
      [
        { zone: "left_cheek", note: "Vùng má trông ổn.", severity: "mild" },
        { zone: "right_cheek", note: "Vùng má trông ổn.", severity: "mild" },
      ],
      displayLabelsVi,
      { cheekSideKnown: false },
    );
    assert.equal(notes.length, 1);
    assert.equal(notes[0]?.note, "Trông ổn.");
  });

  it("caps at MAX_ZONE_NOTES after cheek merge", () => {
    const input = [
      { zone: "left_cheek", note: "Vùng má A.", severity: "mild" as const },
      { zone: "right_cheek", note: "Vùng má B.", severity: "mild" as const },
      { zone: "forehead", note: "Trán.", severity: "mild" as const },
      { zone: "nose", note: "Mũi.", severity: "mild" as const },
      { zone: "chin", note: "Cằm.", severity: "mild" as const },
      { zone: "jawline", note: "Viền hàm.", severity: "mild" as const },
      { zone: "under_eyes", note: "Dưới mắt.", severity: "mild" as const },
    ];
    const notes = visibleZoneNotes(input, displayLabelsVi, { cheekSideKnown: false });
    assert.equal(notes.length, 5);
    assert.equal(notes[0]?.labelKey, CHEEK_UNKNOWN_LABEL_KEY.both);
    assert.equal(notes.filter((n) => n.labelKey === CHEEK_UNKNOWN_LABEL_KEY.both).length, 1);
  });

  it("unknownCheekLabelKey maps left and right", () => {
    assert.equal(unknownCheekLabelKey("left_cheek", 2), CHEEK_UNKNOWN_LABEL_KEY.one);
    assert.equal(unknownCheekLabelKey("right_cheek", 2), CHEEK_UNKNOWN_LABEL_KEY.other);
    assert.equal(unknownCheekLabelKey("right_cheek", 1), CHEEK_UNKNOWN_LABEL_KEY.area);
  });

  it("stripCheekUnknownNotePrefixes removes nested EN prefixes", () => {
    assert.equal(
      stripCheekUnknownNotePrefixes("The other cheek looks fine.", displayLabelsEn, "right_cheek"),
      "Looks fine.",
    );
    assert.equal(
      stripCheekUnknownNotePrefixes("The other looks fine.", displayLabelsEn, "right_cheek"),
      "Looks fine.",
    );
    assert.equal(
      stripCheekUnknownNotePrefixes("The other day it looked red.", displayLabelsEn, "right_cheek"),
      "The other day it looked red.",
    );
    assert.equal(
      stripCheekUnknownNotePrefixes("The other looks fine.", displayLabelsEn, "left_cheek"),
      "The other looks fine.",
    );
    assert.equal(stripCheekUnknownNotePrefixes("The other looks fine.", displayLabelsEn), "The other looks fine.");
    assert.equal(
      stripCheekUnknownNotePrefixes("The other is a bit dry.", displayLabelsEn, "right_cheek"),
      "Is a bit dry.",
    );
  });

  it("reorderCheekSideUnknownDrafts inserts cheek block at first cheek position", () => {
    const ordered = reorderCheekSideUnknownDrafts([
      { zone: "forehead", rawNote: "a", labelKey: "zoneForehead", severityRaw: "mild" },
      { zone: "right_cheek", rawNote: "b", labelKey: "zoneRightCheek", severityRaw: "mild" },
      { zone: "chin", rawNote: "c", labelKey: "zoneChin", severityRaw: "mild" },
      { zone: "left_cheek", rawNote: "d", labelKey: "zoneLeftCheek", severityRaw: "mild" },
    ]);
    assert.deepEqual(
      ordered.map((d) => d.zone),
      ["forehead", "left_cheek", "right_cheek", "chin"],
    );
  });
});