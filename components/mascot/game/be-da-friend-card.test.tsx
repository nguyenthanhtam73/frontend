import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, it } from "node:test";

import { BeDaFriendCard } from "@/components/mascot/game/be-da-friend-card";
import vi from "../../../messages/vi.json";

function renderCard(extra: Partial<Parameters<typeof BeDaFriendCard>[0]> = {}) {
  let action: string | null = null;
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
      <BeDaFriendCard
        nickname="Mèo Máy"
        onClose={() => undefined}
        onAction={(kind) => {
          action = kind;
        }}
        {...extra}
      />
    </NextIntlClientProvider>,
  );
  return { html, action };
}

describe("BeDaFriendCard", () => {
  it("renders header, close control, and primary actions without hide controls", () => {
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
    assert.equal(html.includes("beda-friend-card-foot"), false);
    assert.equal(html.includes("Ẩn bạn này"), false);
    assert.equal(html.includes("Bạn sẽ không thấy bạn này nữa"), false);
  });

  it("anchors the friend card bottom-left above the dock with an even 3-column action grid", () => {
    const css = readFileSync(new URL("./be-da-game.css", import.meta.url), "utf8");
    const anchor = css.match(/\.beda-lobby-chrome \.beda-friend-card[\s\S]*?\n\}/)?.[0] ?? "";
    assert.match(anchor, /left:\s*16px/);
    assert.match(anchor, /top:\s*auto/);
    assert.match(anchor, /bottom:\s*calc\(var\(--beda-nav-reserve\) \+ 12px\)/);
    assert.equal(/translate\(-50%/.test(anchor), false);
    assert.match(anchor, /width:\s*min\(360px,\s*calc\(100vw - 32px\)\)/);
    const spaBlocks = [...css.matchAll(/\.beda-spa > \.beda-friend-card\s*\{([^}]*)\}/g)];
    const spaBottom = spaBlocks.at(-1)?.[1] ?? "";
    assert.match(spaBottom, /bottom:\s*calc\(var\(--beda-nav-reserve\) \+ var\(--beda-spa-bar-strip/);
    const grid = css.match(/\.beda-friend-card \.beda-action-row\.is-primary\s*\{[^}]*\}/)?.[0] ?? "";
    assert.match(grid, /grid-template-columns:\s*repeat\(3,\s*1fr\)/);
    assert.match(grid, /gap:\s*8px/);
    assert.match(grid, /width:\s*100%/);
    const stretchActions =
      css.match(
        /\.beda-friend-card\.beda-actions \.beda-action-row\.is-primary \.beda-action[\s\S]*?\{[^}]*\}/,
      )?.[0] ?? "";
    assert.match(stretchActions, /is-gesture/);
    assert.match(stretchActions, /width:\s*100%/);
    assert.match(stretchActions, /box-sizing:\s*border-box/);
    assert.match(stretchActions, /min-height:\s*44px/);
    assert.match(stretchActions, /justify-content:\s*center/);
    const gestureGrid = css.match(/\.beda-friend-card \.beda-action-row\.is-gesture\s*\{[^}]*\}/)?.[0] ?? "";
    assert.match(gestureGrid, /grid-template-columns:\s*repeat\(2,\s*1fr\)/);
  });
});