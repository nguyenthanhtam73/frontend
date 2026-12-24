import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";

import { BEDA_LOADING_TIPS, BeDaGameOpening } from "@/components/mascot/game/be-da-game-opening";
import { BeDaDrawWait } from "@/components/mascot/game/be-da-pixi-stage";
import {
  BEDA_LAST_GENDER_KEY,
  readLastMascotGender,
  writeCachedMascotGender,
} from "@/lib/mascot/game/mascot-gender-cache";
import en from "../../../messages/en.json";
import vi from "../../../messages/vi.json";
import { buildLoadingArt, OUTPUT } from "../../../scripts/generate-beda-loading-art.mjs";

function render(node: React.ReactNode, messages: typeof vi = vi, locale = "vi") {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="Asia/Ho_Chi_Minh">
      {node}
    </NextIntlClientProvider>,
  );
}

const globals = readFileSync(new URL("../../../app/globals.css", import.meta.url), "utf8");

describe("Bé Da loading screen", () => {
  it("draws the brand, Bé Da, a progress bar, the status line, and a tip", () => {
    const html = render(<BeDaGameOpening testId="beda-gate-wait" gender="female" />);
    assert.match(html, /data-testid="beda-gate-wait"/);
    assert.match(html, /DaDiary/);
    assert.match(html, /data-testid="beda-loading-mascot" data-gender="female"/);
    assert.match(html, /<svg class="beda-loading-figure"[^>]* fill="none"/);
    assert.match(html, /role="progressbar" aria-label="Đang mở Bé Da…"/);
    assert.match(html, /Mẹo nhỏ:<\/strong> Thoa kem chống nắng/);
    assert.equal(html.includes("<img"), false, "the character must not wait on the network");
    assert.equal(html.includes("{id}"), false);
  });

  it("labels each destination and starts on that destination's tip", () => {
    for (const [messageKey, label, tip] of [
      ["game.opening", "Đang mở Bé Da…", "spf"],
      ["game.lobbyEntering", "Đang bước ra Sảnh chung…", "wave"],
      ["game.spaEnteringWarm", "Đang vào Phòng bạn bè…", "consistent"],
    ] as const) {
      const html = render(<BeDaGameOpening testId="x" messageKey={messageKey} />);
      assert.ok(html.includes(label), label);
      assert.match(html, new RegExp(`data-tip="${tip}"`));
    }
  });

  it("draws the account's Bé Da, and both of them while that is unknown", () => {
    const male = render(<BeDaGameOpening testId="x" gender="male" />);
    assert.match(male, /<svg class="beda-loading-figure"[^>]*data-gender="male"/);
    assert.equal(male.includes('data-gender="female"'), false);
    const unknown = render(<BeDaGameOpening testId="x" gender={null} />);
    assert.match(unknown, /data-gender="both"/);
    assert.equal(unknown.match(/<svg class="beda-loading-figure"/g)?.length, 2);
    const ids = [...unknown.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length, "two figures must not share gradient or clip ids");
  });

  it("waits for the browser before guessing from this device", () => {
    const html = render(<BeDaGameOpening testId="x" />);
    assert.equal(html.includes("<svg class=\"beda-loading-figure\""), false);
  });

  it("remembers the last gender seen on the device", () => {
    const bag = new Map<string, string>();
    const store = {
      getItem: (key: string) => bag.get(key) ?? null,
      setItem: (key: string, value: string) => void bag.set(key, value),
      removeItem: (key: string) => void bag.delete(key),
    };
    assert.equal(readLastMascotGender(store), null);
    writeCachedMascotGender(store, "u1", "male");
    assert.equal(bag.get(BEDA_LAST_GENDER_KEY), "male");
    assert.equal(readLastMascotGender(store), "male");
  });

  it("renders nothing once closed and shows retry only when asked", () => {
    assert.equal(render(<BeDaGameOpening testId="x" open={false} />), "");
    assert.equal(render(<BeDaDrawWait open={false} retry={false} onRetry={() => undefined} />), "");
    const waiting = render(<BeDaDrawWait retry={false} onRetry={() => undefined} />);
    assert.match(waiting, /data-testid="beda-draw-wait"/);
    assert.equal(waiting.includes("beda-draw-retry"), false);
    const stuck = render(<BeDaDrawWait retry onRetry={() => undefined} />);
    assert.match(stuck, /data-testid="beda-draw-retry"/);
  });

  it("has every tip in Vietnamese and English", () => {
    for (const tip of BEDA_LOADING_TIPS) {
      assert.ok(vi.mascot.game.loadingTips[tip], `vi ${tip}`);
      assert.ok(en.mascot.game.loadingTips[tip], `en ${tip}`);
    }
    assert.match(render(<BeDaGameOpening testId="x" />, en, "en"), /Little tip:/);
  });

  it("covers the whole viewport above the dock, with dark, fade, and reduced-motion styles", () => {
    const root = globals.match(/\n\.beda-loading \{([^}]*)\}/)?.[1] ?? "";
    assert.match(root, /position:\s*fixed/);
    assert.match(root, /inset:\s*0/);
    assert.match(root, /z-index:\s*2000/);
    assert.match(globals, /\.beda-loading\.is-leaving \{\s*opacity:\s*0;\s*pointer-events:\s*none/);
    assert.match(globals, /html\.dark \.beda-loading-backdrop/);
    assert.match(globals, /prefers-reduced-motion: reduce\) \{\s*\.beda-loading-halo,[\s\S]*?animation:\s*none/);
  });

  it("ships art that matches the drawings in public/mascot", () => {
    assert.equal(readFileSync(OUTPUT, "utf8"), buildLoadingArt());
  });
});
