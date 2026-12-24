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

  it("moves the admin intro reset pill under the HUD", () => {
    const css = readFileSync(path.join(root, "components/mascot/game/be-da-game.css"), "utf8");
    const pill = css.match(/(?:^|\n)\.beda-intro-reset\s*\{[^}]*\}/)?.[0] ?? "";
    assert.match(pill, /top:\s*calc\(var\(--beda-hud-clearance/);
    assert.match(pill, /right:\s*max\(10px/);
    assert.equal(/bottom:\s*calc\(var\(--beda-nav-reserve\)/.test(pill), false);
  });

  it("styles the redesigned opening screen with motion fallbacks", () => {
    const css = readFileSync(path.join(root, "app/globals.css"), "utf8");
    assert.match(css, /\.beda-gate-card/);
    assert.match(css, /\.beda-gate-emblem/);
    assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*\.beda-gate-emblem/);
  });
});