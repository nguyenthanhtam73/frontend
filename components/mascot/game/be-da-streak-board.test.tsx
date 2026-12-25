import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, it } from "node:test";

import { StreakBoard } from "@/components/mascot/game/be-da-streak-board";
import { DEFAULT_GAME_LOOK } from "@/lib/mascot/game/look";
import type { SpaBoardRow, SpaGuest } from "@/lib/mascot/game/spa-room";
import { defaultSnapshot, resolveBeDaView } from "@/lib/mascot/model";
import vi from "../../../messages/vi.json";

const player = resolveBeDaView({
  snapshot: { ...defaultSnapshot(), isDefault: false, mood: "happy" },
  missedDays: 0,
  sessionHappy: true,
  locale: "vi",
});

function guest(nickname: string, sample = false): SpaGuest {
  return {
    id: nickname,
    nickname,
    seat: null,
    x: null,
    y: null,
    facing: "right",
    outfit: "outfit_pajamas",
    hair: "hair_sleep_buns",
    clip: null,
    pose: null,
    sample,
  };
}

function render(
  rows: SpaBoardRow[],
  guests: SpaGuest[] = [],
  watered: string[] = [],
  loading = false,
  me: { nickname?: string; profile?: { display_name?: string; username?: string } | null } = {},
) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
      <StreakBoard
        rows={rows}
        guests={guests}
        youNickname={me.nickname ?? "Lan"}
        youLabel={vi.mascot.game.you}
        youProfile={me.profile}
        watered={watered}
        player={player}
        look={DEFAULT_GAME_LOOK}
        locale="vi"
        loading={loading}
        onClose={() => undefined}
      />
    </NextIntlClientProvider>,
  );
}

describe("streak board", () => {
  it("shows skeleton while board rows are loading", () => {
    const html = render([], [], [], true);
    assert.match(html, /data-board-view="loading"/);
    assert.match(html, /data-testid="beda-board-skeleton"/);
  });

  it("shares medals by distinct streak and hides a zero", () => {
    const html = render(
      [
        { nickname: "Mây Hồng", careStreak: 18 },
        { nickname: "Trà Sữa", careStreak: 18 },
        { nickname: "Mochi", careStreak: 11 },
        { nickname: "Lan", careStreak: 9 },
        { nickname: "Ốc Quế", careStreak: 3 },
        { nickname: "Kẹo Dừa", careStreak: 0 },
      ],
      [guest("Mây Hồng"), guest("Trà Sữa"), guest("Mochi"), guest("Kẹo Dừa")],
      ["Mây Hồng", "Lan"],
    );
    assert.match(html, /Hôm nay 2\/6 bạn đã tưới · xếp theo ngày chăm da/);
    assert.match(html, /data-testid="beda-board-me"/);
    assert.match(html, /beda-board-name">Lan</);
    assert.match(html, /Đã tưới/);
    assert.match(html, /Chưa tưới/);
    assert.match(html, /0 ngày/);
    assert.equal(html.includes("👑"), false);
    assert.equal((html.match(/beda-board-medal/g) ?? []).length, 4);
    assert.match(html, /beda-board-rank">4</);
    assert.match(html, /beda-board-rank">–</);
  });

  const myRow = (nickname: string, profile?: { display_name?: string; username?: string } | null) => {
    const html = render([{ nickname, careStreak: 3 }], [], [nickname], false, { nickname, profile });
    assert.match(html, /data-testid="beda-board-me"/);
    assert.match(html, /data-testid="beda-board-watered"/);
    return html.match(/beda-board-name">([^<]*)</)?.[1];
  };

  it("labels your row with the profile display name", () => {
    assert.equal(myRow("Lan", { display_name: "  Nguyễn Ngọc Lan ", username: "ngoclan" }), "Nguyễn Ngọc Lan");
    assert.equal(myRow("Bé Da 4821", { display_name: "Lan_Anh", username: "lananh" }), "Lan_Anh");
  });

  it("uses a chosen room nickname before the email-derived username", () => {
    assert.equal(myRow("Mochi", { display_name: " ", username: "lan_1a2b3c4d" }), "Mochi");
    assert.equal(myRow("Mochi", null), "Mochi");
    assert.equal(myRow("Bé Da 4821", { username: "lan_1a2b3c4d" }), "lan_1a2b3c4d");
  });

  it("falls back to «Bạn» when there is no name yet", () => {
    assert.equal(myRow("Bé Da 4821", null), "Bạn");
    assert.equal(myRow("Bé Da 4821", { display_name: "", username: "" }), "Bạn");
  });

  it("keeps friends on their own nicknames, even one called «Bạn»", () => {
    const html = render(
      [
        { nickname: "Lan", careStreak: 5 },
        { nickname: "Bạn", careStreak: 2 },
      ],
      [guest("Bạn")],
      [],
      false,
      { profile: { display_name: "Ngọc Lan" } },
    );
    assert.equal((html.match(/data-testid="beda-board-me"/g) ?? []).length, 1);
    assert.deepEqual(
      [...html.matchAll(/beda-board-name">([^<]*)</g)].map((match) => match[1]),
      ["Ngọc Lan", "Bạn"],
    );
  });

  it("keeps the empty line and leaves sample friends off the board", () => {
    const html = render([{ nickname: "Mây Hồng", careStreak: 4 }], [guest("Mây Hồng", true)]);
    assert.match(html, /Chưa có ai trong bảng/);
    assert.equal(html.includes("Mây Hồng"), false);
  });
});
