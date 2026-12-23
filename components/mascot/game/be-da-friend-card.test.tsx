import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, it } from "node:test";

import { BeDaFriendCard } from "@/components/mascot/game/be-da-friend-card";
import vi from "../../../messages/vi.json";

function renderCard(extra: Partial<Parameters<typeof BeDaFriendCard>[0]> = {}) {
  let closed = false;
  let action: string | null = null;
  let hidden: string | null = null;
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
      <BeDaFriendCard
        friendId="meo-may"
        nickname="Mèo Máy"
        onClose={() => {
          closed = true;
        }}
        onAction={(kind) => {
          action = kind;
        }}
        onHide={(id) => {
          hidden = id;
        }}
        {...extra}
      />
    </NextIntlClientProvider>,
  );
  return { html, closed, action, hidden };
}

describe("BeDaFriendCard", () => {
  it("renders header, close control, primary actions, and quiet hide footer", () => {
    const { html } = renderCard();
    assert.match(html, /beda-friend-card-head/);
    assert.match(html, /Mèo Máy/);
    assert.match(html, /data-testid="beda-friend-card-close"/);
    assert.match(html, /aria-label="Đóng thẻ"/);
    assert.match(html, /data-testid="beda-friend-wave"/);
    assert.match(html, /data-testid="beda-friend-heart"/);
    assert.match(html, /data-testid="beda-friend-outfit"/);
    assert.match(html, /Vẫy tay/);
    assert.match(html, /Thả tim/);
    assert.match(html, /Khen đồ/);
    assert.match(html, /beda-friend-card-foot/);
    assert.match(html, /data-hide-step="idle"/);
    assert.match(html, /data-testid="beda-hide-friend"/);
    assert.match(html, /Ẩn bạn này/);
    assert.equal(html.includes("Bạn sẽ không thấy bạn này nữa"), false);
    const waveIdx = html.indexOf("Vẫy tay");
    const hideIdx = html.indexOf("Ẩn bạn này");
    assert.ok(waveIdx >= 0 && hideIdx > waveIdx, "hide action sits below primary buttons");
  });

  it("shows hide confirmation in the footer when confirming", () => {
    const { html } = renderCard({ hideStep: "confirm" });
    assert.match(html, /data-hide-step="confirm"/);
    assert.match(html, /Bạn sẽ không thấy bạn này nữa/);
    assert.match(html, /data-testid="beda-hide-cancel"/);
    assert.match(html, /data-testid="beda-hide-confirm"/);
    assert.match(html, /Huỷ/);
    assert.equal(html.includes('data-testid="beda-hide-friend"'), false);
  });

  it("centers the lobby friend card between HUD and dock with an even 3-column action grid", () => {
    const css = readFileSync(new URL("./be-da-game.css", import.meta.url), "utf8");
    const anchor = css.match(/\.beda-lobby-chrome \.beda-friend-card[\s\S]*?\n\}/)?.[0] ?? "";
    assert.match(anchor, /left:\s*50%/);
    assert.match(anchor, /top:\s*calc\(\(var\(--beda-hud-clearance\)/);
    assert.match(anchor, /translate\(-50%,\s*-50%\)/);
    assert.match(anchor, /bottom:\s*auto/);
    assert.equal(/bottom:\s*calc/.test(anchor), false);
    assert.match(anchor, /width:\s*min\(360px,\s*calc\(100% - 24px\)\)/);
    const grid = css.match(/\.beda-friend-card \.beda-action-row\.is-primary\s*\{[^}]*\}/)?.[0] ?? "";
    assert.match(grid, /grid-template-columns:\s*repeat\(3,\s*1fr\)/);
    assert.match(grid, /gap:\s*8px/);
    assert.match(grid, /width:\s*100%/);
    const action = css.match(
      /\.beda-friend-card\.beda-actions \.beda-action-row\.is-primary \.beda-action\s*\{[^}]*\}/,
    )?.[0] ?? "";
    assert.match(action, /width:\s*100%/);
    assert.match(action, /box-sizing:\s*border-box/);
  });
});