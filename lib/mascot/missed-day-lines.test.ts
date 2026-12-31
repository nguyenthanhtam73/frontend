import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import {
  isUntrustedMascotServerLine,
  mascotBubbleLine,
  resolveBeDaView,
  defaultSnapshot,
} from "@/lib/mascot/model";

import en from "@/messages/en.json";
import vi from "@/messages/vi.json";

const MISSED_DAY_KEYS = [
  "reminder",
  "sad_pillow",
  "pouty_arms_crossed",
  "back_turned",
  "note_on_mirror",
  "pot_on_head_corner",
  "suitcase_leaving",
  "waiting_door_sign",
  "waiting_door_abandoned",
] as const;

const BANNED = [/giận/i, /bỏ rơi/i, /routine/i, /\bmad\b/i, /\babandoned\b/i, /\bwall\b/i];
const SVG_TEXT_BANNED = [/giận/i, /bỏ rơi/i, /\bmad\b/i, /\babandoned\b/i];

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MASCOT_PUBLIC = path.join(ROOT, "public", "mascot");

function walkSvgs(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkSvgs(full));
    else if (entry.name.endsWith(".svg")) out.push(full);
  }
  return out;
}

function svgTextNodes(file: string): string[] {
  const svg = readFileSync(file, "utf8");
  return [...svg.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/gi)].map((m) => m[1]!.trim());
}

const tVi = (key: string) => vi.mascot.lines[key as keyof typeof vi.mascot.lines];
const tEn = (key: string) => en.mascot.lines[key as keyof typeof en.mascot.lines];

describe("missed-day mascot lines", () => {
  for (const locale of ["vi", "en"] as const) {
    it(`keeps banned words out of ${locale} missed-day lines`, () => {
      const lines = locale === "vi" ? vi.mascot.lines : en.mascot.lines;
      for (const key of MISSED_DAY_KEYS) {
        const text = lines[key];
        for (const pattern of BANNED) {
          assert.equal(pattern.test(text), false, `${locale}.${key}: ${text}`);
        }
      }
    });
  }

  it("keeps harsh words out of mascot SVG <text> nodes", () => {
    for (const file of walkSvgs(MASCOT_PUBLIC)) {
      const rel = path.relative(ROOT, file);
      for (const text of svgTextNodes(file)) {
        for (const pattern of SVG_TEXT_BANNED) {
          assert.equal(pattern.test(text), false, `${rel}: ${text}`);
        }
      }
    }
  });

  it("does not ban innocuous copy that contains tường as part of another word", () => {
    assert.equal(isUntrustedMascotServerLine("hoa tường vi"), false);
    assert.equal(isUntrustedMascotServerLine("Bé Da quay mặt vào tường một chút."), true);
  });

  it("rejects harsh legacy server lines and uses the client line for that mood", () => {
    assert.equal(isUntrustedMascotServerLine("Giận rồi đó!"), true);
    assert.equal(isUntrustedMascotServerLine("Tôi đã bị bỏ rơi ở đây"), true);
    const view = resolveBeDaView({
      snapshot: {
        ...defaultSnapshot(),
        mood: "note_on_mirror",
        missedDays: 8,
        isDefault: false,
        lineVi: "Giận rồi đó!",
      },
      missedDays: 8,
      sessionHappy: false,
      locale: "vi",
    });
    assert.equal(view.useServerLine, false);
    assert.equal(mascotBubbleLine(view, tVi), vi.mascot.lines.note_on_mirror);
  });
});