import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { phongDevParamsFromSearch } from "@/lib/mascot/game/phong-dev-params";

describe("phongDevParamsFromSearch", () => {
  it("parses routine sheet dev flags", () => {
    const p = phongDevParamsFromSearch({
      routine: "filled",
      open: "1",
      edit: "1",
      theme: "dark",
      w: "390",
      h: "844",
    });
    assert.equal(p.state, "filled");
    assert.equal(p.open, true);
    assert.equal(p.initiallyEdit, true);
    assert.equal(p.theme, "dark");
    assert.equal(p.width, 390);
    assert.equal(p.height, 844);
  });

  it("parses journal preview query params", () => {
    const closed = phongDevParamsFromSearch({ journal: "form" });
    assert.equal(closed.journalOpen, false);
    assert.equal(closed.journalPreview, "form");

    const openForm = phongDevParamsFromSearch({
      journal: "form",
      journalOpen: "1",
    });
    assert.equal(openForm.journalOpen, true);
    assert.equal(openForm.journalPreview, "form");

    const done = phongDevParamsFromSearch({
      journal: "today",
      journalOpen: "1",
      theme: "dark",
    });
    assert.equal(done.journalPreview, "today");
    assert.equal(done.journalOpen, true);
    assert.equal(done.theme, "dark");

    const bubble = phongDevParamsFromSearch({ bubble: "1", w: "820" });
    assert.equal(bubble.speechBubble, true);
  });

  it("parses cosmetic cabinet preview query params", () => {
    const open = phongDevParamsFromSearch({ cabinetOpen: "1", cabinet: "list" });
    assert.equal(open.cabinetOpen, true);
    assert.equal(open.cabinetPreview, "list");

    const empty = phongDevParamsFromSearch({ cabinetOpen: "1", cabinet: "empty" });
    assert.equal(empty.cabinetPreview, "empty");

    const add = phongDevParamsFromSearch({ cabinet: "add", cabinetOpen: "1" });
    assert.equal(add.cabinetPreview, "add");

    const error = phongDevParamsFromSearch({ cabinet: "error", cabinetOpen: "1" });
    assert.equal(error.cabinetPreview, "error");
  });

  it("parses in-room progress preview query params", () => {
    const closed = phongDevParamsFromSearch({ progress: "populated" });
    assert.equal(closed.progressOpen, false);
    assert.equal(closed.progressPreview, "populated");

    const open = phongDevParamsFromSearch({ progressOpen: "1", progress: "single" });
    assert.equal(open.progressOpen, true);
    assert.equal(open.progressPreview, "single");

    const empty = phongDevParamsFromSearch({ progressOpen: "1", progress: "empty" });
    assert.equal(empty.progressPreview, "empty");

    const err = phongDevParamsFromSearch({ progressOpen: "1", progress: "error" });
    assert.equal(err.progressPreview, "error");
  });
});