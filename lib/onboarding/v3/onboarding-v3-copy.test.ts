import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import en from "@/messages/en.json";
import vi from "@/messages/vi.json";

const BANNED = [/mày/i, /hàng rào/i, /\bBeta\b/, /kỵ nhau/i];
const BANNED_EN = [/\bmày\b/i, /hàng rào/i, /\bBeta\b/, /kỵ nhau/i];

function collectStrings(node: unknown, out: string[] = []): string[] {
  if (typeof node === "string") {
    out.push(node);
    return out;
  }
  if (Array.isArray(node)) {
    for (const item of node) collectStrings(item, out);
    return out;
  }
  if (node && typeof node === "object") {
    for (const value of Object.values(node as Record<string, unknown>)) {
      collectStrings(value, out);
    }
  }
  return out;
}

describe("onboarding v3 copy guard", () => {
  it("removes guest-account phrases from onboarding intro metadata", () => {
    assert.ok(!vi.onboarding.intro.includes("chưa cần tài khoản"));
    assert.ok(!vi.metadata.onboarding.description.includes("chưa cần tài khoản"));
    assert.ok(!en.onboarding.intro.toLowerCase().includes("no account yet"));
    assert.ok(!en.metadata.onboarding.description.toLowerCase().includes("no account yet"));
  });

  it("keeps v3 strings plain and Bé Da bubbles free of banned words", () => {
    const v3Strings = collectStrings(vi.onboarding.v3);
    const bubbles = [
      vi.onboarding.v3.goal.bubble,
      vi.onboarding.v3.concerns.bubble,
      vi.onboarding.v3.skinType.bubble,
    ];
    for (const text of v3Strings) {
      for (const rule of BANNED) {
        assert.ok(!rule.test(text), `vi v3 hit ${rule}: ${text}`);
      }
    }
    for (const bubble of bubbles) {
      assert.ok(!/routine/i.test(bubble), bubble);
    }
    for (const text of collectStrings(en.onboarding.v3)) {
      for (const rule of BANNED_EN) {
        assert.ok(!rule.test(text), `en v3 hit ${rule}: ${text}`);
      }
    }
  });

  it("does not edit FAQ onboarding answers outside the intro lines", () => {
    const faq = fs.readFileSync(path.join(process.cwd(), "messages/vi.json"), "utf8");
    const faqHits = (faq.match(/chưa cần tài khoản/g) ?? []).length;
    assert.ok(faqHits >= 1, "FAQ copy unchanged");
  });
});