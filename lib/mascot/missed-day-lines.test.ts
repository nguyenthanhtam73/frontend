import assert from "node:assert/strict";
import { describe, it } from "node:test";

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

const BANNED = [/giận/i, /bỏ rơi/i, /routine/i, /tường/i, /\bmad\b/i, /\babandoned\b/i, /\bwall\b/i];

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