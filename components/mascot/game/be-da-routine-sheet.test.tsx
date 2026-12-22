import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, it } from "node:test";

import { BeDaRoutineSheet } from "@/components/mascot/game/be-da-routine-sheet";
import type { RoutineDTO } from "@/lib/types/routine";
import vi from "../../../messages/vi.json";

const EMPTY_ROUTINE: RoutineDTO = {
  user_id: "u",
  routine_date: "2026-06-01",
  morning: [],
  evening: [],
  saved: false,
};

const FILLED_ROUTINE: RoutineDTO = {
  user_id: "u",
  routine_date: "2026-06-01",
  morning: [
    { id: "m1", title: "Sữa rửa mặt", category: "cleanser", completed: false },
    { id: "m2", title: "Kem chống nắng", category: "spf", completed: true },
  ],
  evening: [{ id: "e1", title: "Tẩy trang", category: "cleanser", completed: false }],
  saved: true,
};

function render(extra: Partial<Parameters<typeof BeDaRoutineSheet>[0]> = {}) {
  const props: Parameters<typeof BeDaRoutineSheet>[0] = {
    open: true,
    locale: "vi",
    routine: EMPTY_ROUTINE,
    routineLoading: false,
    profile: null,
    profileLoading: false,
    initiallyEdit: false,
    onClose: () => undefined,
    onToggleStep: () => undefined,
    onCreate: () => undefined,
    onSaveEdit: async () => true,
    ...extra,
  };
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
      <BeDaRoutineSheet {...props} />
    </NextIntlClientProvider>,
  );
}

describe("BeDa routine sheet", () => {
  it("shows empty state with in-game create CTA when profile exists", () => {
    const html = render({
      profile: { id: "p1", user_id: "u", skill_level: "beginner", version: 1, created_at: "", updated_at: "", skin_type: "oily" },
    });
    assert.match(html, /data-testid="beda-routine-sheet"/);
    assert.match(html, /data-testid="beda-routine-empty"/);
    assert.match(html, /data-testid="beda-routine-create"/);
    assert.match(html, /Tạo lịch chăm da/);
    assert.match(html, /Lịch chăm da/);
    assert.equal(html.includes('href="/routine"'), false);
  });

  it("shows profile picker when no skin profile exists", () => {
    const html = render({ profile: null, profileLoading: false });
    assert.match(html, /data-testid="beda-routine-profile-pick"/);
    assert.match(html, /data-testid="beda-routine-skin-oily"/);
    assert.match(html, /data-testid="beda-routine-concern-acne"/);
  });

  it("shows structured skeleton while routine loads", () => {
    const html = render({ routine: undefined, routineLoading: true, profileLoading: true });
    assert.match(html, /data-testid="beda-routine-skeleton"/);
    assert.equal(html.includes('data-testid="beda-routine-create"'), false);
  });

  it("shows Sáng/Tối tabs and steps when routine exists", () => {
    const html = render({ routine: FILLED_ROUTINE });
    assert.match(html, /data-testid="beda-routine-tab-morning"/);
    assert.match(html, /data-testid="beda-routine-tab-evening"/);
    assert.match(html, /data-testid="beda-routine-step"/);
    assert.match(html, /data-testid="beda-routine-progress"/);
    assert.match(html, /\d\/\d bước/);
    assert.match(html, /Sữa rửa mặt|Tẩy trang/);
    assert.equal(html.includes("data-testid=\"beda-routine-empty\""), false);
  });

  it("shows retry UI and hides create when routine load fails", () => {
    const html = render({
      routineLoadError: true,
      profile: null,
    });
    assert.match(html, /data-testid="beda-routine-load-error"/);
    assert.match(html, /data-testid="beda-routine-retry-load"/);
    assert.match(html, /Thử lại/);
    assert.equal(html.includes('data-testid="beda-routine-create"'), false);
    assert.equal(html.includes('data-testid="beda-routine-profile-pick"'), false);
  });

  it("shows retry UI and hides create when skin profile load fails", () => {
    const html = render({ profileLoadError: true, profile: null });
    assert.match(html, /data-testid="beda-routine-retry-load"/);
    assert.equal(html.includes('data-testid="beda-routine-profile-pick"'), false);
  });

  it("shows edit mode footer when initiallyEdit is set", () => {
    const html = render({
      routine: FILLED_ROUTINE,
      initiallyEdit: true,
      onSaveEdit: async () => true,
    });
    assert.match(html, /data-testid="beda-routine-editing"/);
    assert.match(html, /data-testid="beda-routine-edit-cancel"/);
    assert.match(html, /data-testid="beda-routine-edit-save"/);
    assert.match(html, /Lưu thay đổi/);
    assert.match(html, /data-testid="beda-routine-edit-step-input"/);
  });

  it("shows Chỉnh sửa trigger when routine exists", () => {
    const html = render({ routine: FILLED_ROUTINE });
    assert.match(html, /data-testid="beda-routine-edit-start"/);
    assert.match(html, /Chỉnh sửa/);
  });

  it("uses overlay z-index above room chrome", () => {
    const css = readFileSync(new URL("./be-da-game.css", import.meta.url), "utf8");
    assert.match(css, /\.beda-routine-overlay[\s\S]*z-index:\s*var\(--beda-room-overlay-z,\s*1200\)/);
    assert.match(css, /\.beda-routine-overlay \.beda-routine-sheet[\s\S]*border-radius:\s*22px/);
    assert.match(css, /\.beda-routine-sheet-body[\s\S]*flex:\s*1[\s\S]*overflow-y:\s*auto/);
    assert.match(css, /\.beda-routine-retry[\s\S]*min-height:\s*48px/);
    assert.match(css, /\.beda-routine-edit-act[\s\S]*min-height:\s*44px/);
  });
});