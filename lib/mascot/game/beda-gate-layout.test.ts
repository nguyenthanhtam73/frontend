import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../..");

describe("Bé Da gate & joystick layout", () => {
  it("anchors the joystick bottom-left and can fade when hidden", () => {
    const css = readFileSync(path.join(root, "components/mascot/game/be-da-game.css"), "utf8");
    const block = css.match(/(?:^|\n)\.beda-joystick\s*\{[^}]*\}/)?.[0] ?? "";
    assert.match(block, /left:\s*max\(14px/);
    assert.match(block, /right:\s*auto/);
    assert.match(block, /bottom:\s*calc\(var\(--beda-nav-reserve\)/);
    assert.match(css, /\.beda-joystick\.is-hidden/);
    assert.match(css, /\.beda-joystick\[data-active="1"\]/);
  });

  it("keeps the playing count and the admin reset in the top HUD, stacked on phones", () => {
    const css = readFileSync(path.join(root, "components/mascot/game/be-da-game.css"), "utf8");
    const slot = css.match(/(?:^|\n)\.beda-hud-room\s*\{[^}]*\}/)?.[0] ?? "";
    assert.match(slot, /margin-left:\s*auto/);
    assert.match(css, /@media \(max-width: 599px\)\s*\{\s*\.beda-hud-room\s*\{[^}]*flex-direction:\s*column/);
    const pill = css.match(/(?:^|\n)\.beda-intro-reset\s*\{[^}]*\}/)?.[0] ?? "";
    assert.match(pill, /position:\s*relative/);
    assert.equal(/\b(bottom|top):/.test(pill), false);
  });

  it("lifts the Phòng bạn bè pill row above the nav quest badge", () => {
    const css = readFileSync(path.join(root, "components/mascot/game/be-da-game.css"), "utf8");
    const spaBar = css.match(/\.beda-spa \.beda-room-bar\s*\{([^}]*)\}/)?.[1] ?? "";
    assert.match(spaBar, /var\(--beda-spa-nav-badge-clear/);
    assert.match(css, /--beda-spa-bar-strip:\s*76px/);
    const spaJoy = css.match(/\.beda-spa \.beda-joystick\s*\{([^}]*)\}/)?.[1] ?? "";
    assert.match(spaJoy, /var\(--beda-spa-bar-strip/);
  });
});