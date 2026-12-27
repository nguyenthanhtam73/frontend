import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  addEditStepFromTitle,
  buildBedaManualEditPayload,
  canAddEditStep,
  canDeleteEditStep,
  cloneStepsForEdit,
  deleteEditStep,
  isNonEmptyStepTitle,
  moveEditStep,
  renameEditStep,
  validateBedaEditDraft,
} from "@/lib/mascot/game/beda-routine-edit";
import { ROUTINE_MAX_STEPS_PER_SESSION } from "@/lib/routine/step-limits";
import type { RoutineDTO } from "@/lib/types/routine";

const PRIOR: RoutineDTO = {
  user_id: "u",
  routine_date: "2026-06-01",
  saved: true,
  skill_mode: "beginner",
  source: "manual",
  notes: "keep",
  morning: [
    { id: "m1", title: "Sữa rửa mặt", category: "cleanser", completed: true },
    { id: "m2", title: "SPF", category: "spf", completed: false },
  ],
  evening: [{ id: "e1", title: "Tẩy trang", category: "cleanser", completed: true }],
};

describe("beda-routine-edit", () => {
  it("rejects empty and whitespace-only step names on add", () => {
    assert.equal(isNonEmptyStepTitle("   "), false);
    assert.equal(addEditStepFromTitle([], "   ").ok, false);
    assert.equal(addEditStepFromTitle([], "").ok, false);
    const added = addEditStepFromTitle([], "Toner");
    assert.equal(added.ok, true);
    if (added.ok) assert.equal(added.steps[0]?.title, "Toner");
  });

  it("adds quick-pick titles as categorized steps", () => {
    const added = addEditStepFromTitle([], "Kem chống nắng");
    assert.equal(added.ok, true);
    if (added.ok) assert.equal(added.steps[0]?.category, "spf");
  });

  it("renames while keeping editKey", () => {
    const draft = cloneStepsForEdit(PRIOR.morning);
    const out = renameEditStep(draft, "m1", "  Gel rửa mặt  ");
    assert.equal(out[0]?.title, "  Gel rửa mặt  ");
    assert.equal(out[0]?.editKey, "m1");
    assert.equal(validateBedaEditDraft(out, PRIOR.evening).canSave, true);
    assert.equal(validateBedaEditDraft(renameEditStep(draft, "m1", "   "), PRIOR.evening).canSave, false);
  });

  it("deletes, reorders, and enforces min delete when sole session", () => {
    let draft = cloneStepsForEdit(PRIOR.morning);
    draft = moveEditStep(draft, "m2", -1);
    assert.equal(draft[0]?.id, "m2");
    const del = deleteEditStep(draft, "m2", PRIOR.evening);
    assert.equal(del.ok, true);
    const lone = deleteEditStep(cloneStepsForEdit([PRIOR.morning[0]!]), "m1", []);
    assert.equal(lone.ok, false);
    assert.equal(canDeleteEditStep(cloneStepsForEdit([PRIOR.morning[0]!]), []), false);
    assert.equal(canDeleteEditStep(cloneStepsForEdit(PRIOR.morning), []), true);
    assert.equal(canDeleteEditStep(cloneStepsForEdit(PRIOR.morning), PRIOR.evening), true);
  });

  it("enforces max steps per session", () => {
    const long = Array.from({ length: ROUTINE_MAX_STEPS_PER_SESSION }, (_, i) => ({
      id: `s${i}`,
      editKey: `s${i}`,
      title: `Step ${i}`,
      category: "other",
      completed: false,
    }));
    assert.equal(canAddEditStep(long), false);
    assert.equal(addEditStepFromTitle(long, "Extra").ok, false);
  });

  it("preserves completion and other session on manual_edit payload", () => {
    let draft = renameEditStep(cloneStepsForEdit(PRIOR.morning), "m1", "Rửa sáng");
    draft = moveEditStep(draft, "m2", -1);

    const body = buildBedaManualEditPayload(PRIOR, "morning", draft);
    assert.equal(body.save_kind, "manual_edit");
    assert.equal(body.notes, "keep");
    assert.deepEqual(
      body.evening.map((s) => s.id),
      ["e1"],
    );
    assert.equal(body.evening[0]?.completed, true);
    const m1 = body.morning.find((s) => s.id === "m1");
    const m2 = body.morning.find((s) => s.id === "m2");
    assert.equal(m1?.title, "Rửa sáng");
    assert.equal(m1?.completed, true);
    assert.equal(m2?.completed, false);
    assert.equal(body.morning[0]?.id, "m2");
  });

  it("preserves evening untouched when editing evening only", () => {
    const draft = cloneStepsForEdit(PRIOR.evening);
    const withNew = addEditStepFromTitle(draft, "Kem dưỡng ẩm");
    assert.equal(withNew.ok, true);
    if (!withNew.ok) return;
    const body = buildBedaManualEditPayload(PRIOR, "evening", withNew.steps);
    assert.deepEqual(
      body.morning.map((s) => s.id),
      ["m1", "m2"],
    );
    assert.equal(body.morning[0]?.completed, true);
    assert.equal(body.evening.length, 2);
    assert.equal(body.evening[1]?.completed, false);
  });
});