import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  isNeverCheckedInCheckIn,
  userNoteForD0SkipSubmit,
} from "./d0-form";
import { canSubmitCheckIn, isSkipModeReady } from "./check-in-submit";

describe("isNeverCheckedInCheckIn", () => {
  it("treats guests and empty streak as D0", () => {
    assert.equal(isNeverCheckedInCheckIn({ streak: null }), true);
    assert.equal(isNeverCheckedInCheckIn({ streak: undefined }), true);
    assert.equal(isNeverCheckedInCheckIn({ streak: { current_streak: 0 } }), true);
  });

  it("turns off after a completed server check-in", () => {
    assert.equal(
      isNeverCheckedInCheckIn({ streak: { current_streak: 1 } }),
      false,
    );
    assert.equal(
      isNeverCheckedInCheckIn({
        streak: { current_streak: 0, first_check_in_date: "2026-09-17" },
      }),
      false,
    );
  });

  it("turns off after a successful first check-in this session", () => {
    assert.equal(
      isNeverCheckedInCheckIn({
        streak: null,
        completedThisSession: true,
      }),
      false,
    );
  });
});

describe("userNoteForD0SkipSubmit", () => {
  const canned = "First check-in without photo";

  it("fills a canned note when skip-mode would not be ready", () => {
    assert.equal(
      userNoteForD0SkipSubmit({
        conditions: [],
        symptoms: [],
        userNote: "",
        cannedNote: canned,
      }),
      canned,
    );
    assert.equal(
      userNoteForD0SkipSubmit({
        conditions: [],
        symptoms: [],
        userNote: "   ",
        cannedNote: canned,
      }),
      canned,
    );
  });

  it("keeps an existing note or tags instead of overwriting", () => {
    assert.equal(
      userNoteForD0SkipSubmit({
        conditions: [],
        symptoms: [],
        userNote: "a bit dry",
        cannedNote: canned,
      }),
      "a bit dry",
    );
    assert.equal(
      userNoteForD0SkipSubmit({
        conditions: ["oily"],
        symptoms: [],
        userNote: "",
        cannedNote: canned,
      }),
      "",
    );
  });
});

describe("D0 no-photo submit", () => {
  it("the canned note makes skip-mode submit-ready", () => {
    const userNote = userNoteForD0SkipSubmit({
      conditions: [],
      symptoms: [],
      userNote: "",
      cannedNote: "Check-in không ảnh — lần đầu",
    });
    const skipModeReady = isSkipModeReady({
      conditions: [],
      symptoms: [],
      userNote,
    });
    assert.equal(skipModeReady, true);
    assert.equal(
      canSubmitCheckIn({ skipMode: true, photoCount: 0, skipModeReady }),
      true,
    );
  });
});
