import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, it } from "node:test";

import { BeDaHallChip, BeDaHallPicker } from "@/components/mascot/game/be-da-hall-switcher";
import en from "../../../messages/en.json";
import vi from "../../../messages/vi.json";

function renderPicker(
  extra: Partial<Parameters<typeof BeDaHallPicker>[0]> = {},
  locale: "vi" | "en" = "vi",
) {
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
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : vi} timeZone="Asia/Ho_Chi_Minh">
      <BeDaHallPicker {...props} />
    </NextIntlClientProvider>,
  );
}

function renderChip(showCount?: boolean, locale: "vi" | "en" = "vi") {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : vi} timeZone="Asia/Ho_Chi_Minh">
      <BeDaHallChip
        hall={1}
        count={12}
        cap={28}
        label={locale === "vi" ? "Sảnh 1 · 12/28" : undefined}
        showCount={showCount}
        onOpen={() => undefined}
      />
    </NextIntlClientProvider>,
  );
}

const HEADCOUNT = /\d+\s*\/\s*\d+/;
const text = (html: string) => html.replace(/<[^>]*>/g, " ");

describe("BeDa hall headcount", () => {
  it("is absent from a regular player's pill and its aria-label", () => {
    for (const [locale, name] of [["vi", "Sảnh 1"], ["en", "Hall 1"]] as const) {
      const html = renderChip(undefined, locale);
      assert.match(html, new RegExp(`class="beda-hall-text">${name}</span>`));
      assert.match(html, new RegExp(`aria-label="[^"]*${name}"`));
      assert.doesNotMatch(html, HEADCOUNT);
    }
  });

  it("is absent from a regular player's picker, which only marks a full hall", () => {
    for (const [locale, full] of [["vi", "Đầy"], ["en", "Full"]] as const) {
      const html = renderPicker({}, locale);
      assert.match(html, new RegExp(`is-full">${full}</span>`));
      assert.doesNotMatch(text(html), HEADCOUNT);
      assert.doesNotMatch(html, /aria-label="[^"]*\d+\/\d+/);
      assert.doesNotMatch(html, /beda-hall-row-(count|bar|fill)/);
    }
    const full = renderPicker({ notice: { kind: "lobby_full", cap: 28 } });
    assert.match(full, /Sảnh này vừa đầy rồi/);
    assert.doesNotMatch(text(full), HEADCOUNT);
  });

  it("stays on an admin's pill and picker", () => {
    assert.match(renderChip(true), /class="beda-hall-text">Sảnh 1 · 12\/28<\/span>/);
    assert.match(renderChip(true), /aria-label="[^"]*12\/28"/);
    assert.match(renderChip(true, "en"), /Hall 1 · 12\/28/);
    const html = renderPicker({ showCount: true });
    assert.match(html, /beda-hall-row-count">12(<!-- -->)?\/(<!-- -->)?28</);
    assert.match(html, /beda-hall-row-fill/);
    assert.match(renderPicker({ showCount: true, notice: { kind: "lobby_full", cap: 28 } }), /28\/28 rồi/);
  });
});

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
    assert.match(html, /is-full">Đầy</);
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