import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  routineSheetLoadFailed,
  routineSheetMayCreate,
} from "@/lib/mascot/game/beda-routine-sheet-ui";

describe("beda-routine-sheet-ui", () => {
  it("treats load errors as failed once queries are settled", () => {
    assert.equal(
      routineSheetLoadFailed({ routineLoadError: true, routineLoading: false }),
      true,
    );
    assert.equal(
      routineSheetLoadFailed({ profileLoadError: true, profileLoading: false }),
      true,
    );
    assert.equal(
      routineSheetLoadFailed({ routineLoadError: true, routineLoading: true }),
      false,
    );
  });

  it("disallows create when either query failed", () => {
    assert.equal(routineSheetMayCreate({ routineLoadError: true }), false);
    assert.equal(routineSheetMayCreate({ profileLoadError: true }), false);
    assert.equal(routineSheetMayCreate({}), true);
  });
});