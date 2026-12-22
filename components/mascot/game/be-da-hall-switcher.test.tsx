import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, it } from "node:test";

import { BeDaHallPicker } from "@/components/mascot/game/be-da-hall-switcher";
import vi from "../../../messages/vi.json";

function renderPicker(extra: Partial<Parameters<typeof BeDaHallPicker>[0]> = {}) {
  const props: Parameters<typeof BeDaHallPicker>[0] = {
    open: true,
    hall: 1,
    counts: [
      { lobby: 1, count: 12, cap: 28, label: "Sảnh 1 · 12/28", has_friend: false },
      { lobby: 3, count: 28, cap: 28, label: "Sảnh 3 · 28/28", has_friend: true },
    ],
    switching: false,
    switchBlocked: false,
    notice: null,
    onClose: () => undefined,
    onPickHall: () => undefined,
    onLeastFull: () => undefined,
    onDismissNotice: () => undefined,
    ...extra,
  };
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
      <BeDaHallPicker {...props} />
    </NextIntlClientProvider>,
  );
}

describe("BeDa hall picker", () => {
  it("marks current hall, friend badge, and full hall disabled", () => {
    const html = renderPicker();
    assert.match(html, /data-testid="beda-hall-sheet"/);
    assert.match(html, /data-testid="beda-hall-row-1"[^>]*data-here="true"/);
    assert.match(html, /data-testid="beda-hall-row-3"[^>]*data-full="true"/);
    assert.match(html, /data-testid="beda-hall-row-3"[^>]*data-has-friend="true"/);
    assert.match(html, /data-testid="beda-hall-row-3"[^>]*disabled=""/);
    assert.match(html, /Vào sảnh vắng nhất/);
    assert.match(html, /Đang ở đây/);
    assert.match(html, /Có bạn/);
    assert.match(html, /Đã đầy/);
  });

  it("shows cooldown notice text", () => {
    const html = renderPicker({ notice: { kind: "cooldown", seconds: 2 } });
    assert.match(html, /data-testid="beda-hall-notice"/);
    assert.match(html, /Đợi 2 giây nữa/);
  });

  it("keeps hall chip layout rules on narrow phones", () => {
    const css = readFileSync(new URL("./be-da-game.css", import.meta.url), "utf8");
    assert.match(css, /\.beda-hall[\s\S]*max-width/);
    assert.match(css, /@media \(max-width: 390px\)[\s\S]*\.beda-hall/);
    assert.match(css, /\.beda-hall-sheet-foot/);
    assert.match(css, /\.beda-hall-overlay \.beda-hall-sheet[\s\S]*flex-direction:\s*column/);
  });
});