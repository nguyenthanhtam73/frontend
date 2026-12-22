import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  bedaJournalTodayKey,
  buildJournalCheckInFormData,
  emptyBedaJournalDraft,
  isJournalCheckedInToday,
  recentJournalHistory,
  shouldShowJournalFormAfterLoad,
  todayJournalEntry,
  validateJournalDraft,
} from "@/lib/mascot/game/beda-journal";
import { journalSymptomsDefaultExpanded } from "@/lib/mascot/game/beda-journal-ui";
import {
  bedaSheetAwaitingFirstPayload,
  clearBedaSheetMemoryCaches,
  readBedaSheetMemoryCache,
  writeBedaSheetMemoryCache,
} from "@/lib/mascot/game/beda-sheet-cache";
import type { ProgressEntryDTO } from "@/lib/types/progress";

const entries: ProgressEntryDTO[] = [
  {
    id: "a",
    check_date: "2026-06-02",
    created_at: "2026-06-02T08:00:00Z",
    image_urls: [],
    status: "completed",
    tags: ["oily"],
  },
  {
    id: "b",
    check_date: "2026-06-01",
    created_at: "2026-06-01T08:00:00Z",
    image_urls: ["/uploads/x.jpg"],
    status: "completed",
    user_note: "Ổn",
  },
  {
    id: "c",
    check_date: "2026-05-30",
    created_at: "2026-05-30T08:00:00Z",
    image_urls: [],
    status: "completed",
  },
];

describe("beda-journal", () => {
  it("uses Vietnam calendar for today key", () => {
    const key = bedaJournalTodayKey(new Date("2026-06-01T17:00:00Z"));
    assert.equal(key, "2026-06-02");
  });

  it("detects today's entry and recent history", () => {
    const today = "2026-06-02";
    assert.equal(isJournalCheckedInToday(entries, today), true);
    assert.equal(todayJournalEntry(entries, today)?.id, "a");
    const recent = recentJournalHistory(entries, today, 5);
    assert.deepEqual(
      recent.map((e) => e.id),
      ["b", "c"],
    );
    assert.equal(isJournalCheckedInToday(entries, "2026-06-03"), false);
  });

  it("validates skip-mode drafts and builds POST form data", () => {
    assert.deepEqual(validateJournalDraft(emptyBedaJournalDraft()), {
      ok: false,
      reason: "need_tags",
    });
    const draft = { ...emptyBedaJournalDraft(), conditions: ["dry"], userNote: " Căng " };
    assert.deepEqual(validateJournalDraft(draft), { ok: true });
    const fd = buildJournalCheckInFormData({
      draft,
      locale: "vi",
      skillMode: "beginner",
    });
    assert.equal(fd.get("skip_mode"), "true");
    assert.equal(fd.get("user_note"), " Căng ");
    const conditions = fd.get("conditions");
    assert.equal(typeof conditions, "string");
    assert.match(String(conditions), /dry/);
  });

  it("expands secondary symptoms when any are pre-selected", () => {
    assert.equal(journalSymptomsDefaultExpanded([]), false);
    assert.equal(journalSymptomsDefaultExpanded(["itching"]), true);
  });

  it("scopes sheet memory cache per user scope", () => {
    clearBedaSheetMemoryCaches();
    writeBedaSheetMemoryCache("test", { ok: 1 }, "user-a");
    writeBedaSheetMemoryCache("test", { ok: 2 }, "user-b");
    assert.deepEqual(readBedaSheetMemoryCache("test", "user-a"), { ok: 1 });
    assert.deepEqual(readBedaSheetMemoryCache("test", "user-b"), { ok: 2 });
    clearBedaSheetMemoryCaches();
  });

  it("detects first-payload loading for skeletons", () => {
    assert.equal(bedaSheetAwaitingFirstPayload(undefined, false), true);
    assert.equal(bedaSheetAwaitingFirstPayload({ entries: [] }, false), false);
    assert.equal(bedaSheetAwaitingFirstPayload(undefined, true), false);
  });

  it("keeps error state from opening an empty form", () => {
    assert.equal(
      shouldShowJournalFormAfterLoad({ loadError: true, checkedInToday: false }),
      false,
    );
    assert.equal(
      shouldShowJournalFormAfterLoad({ loadError: false, checkedInToday: false }),
      true,
    );
    assert.equal(
      shouldShowJournalFormAfterLoad({ loadError: false, checkedInToday: true }),
      false,
    );
  });
});