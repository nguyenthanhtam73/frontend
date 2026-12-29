import assert from "node:assert/strict";
import { describe, it } from "node:test";

import en from "@/messages/en.json";
import vi from "@/messages/vi.json";

/** Disallow product-launch «Beta» in any translated string value. */
const DISALLOWED_BETA = /\bbeta\b/i;

/** Skincare ingredient wording allowed in copy (not launch Beta). */
const ALLOWED_INGREDIENT = /\bbeta[- ]?(glucan|hydroxy)/i;

type StringHit = { path: string; value: string };

function collectStringValues(obj: unknown, path: string, out: StringHit[]): void {
  if (typeof obj === "string") {
    out.push({ path, value: obj });
    return;
  }
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      collectStringValues(obj[i], `${path}[${i}]`, out);
    }
    return;
  }
  if (obj && typeof obj === "object") {
    for (const [key, val] of Object.entries(obj)) {
      collectStringValues(val, path ? `${path}.${key}` : key, out);
    }
  }
}

describe("i18n copy guard", () => {
  for (const [locale, messages] of [
    ["vi", vi],
    ["en", en],
  ] as const) {
    it(`has no user-facing «Beta» in ${locale} message values`, () => {
      const hits: StringHit[] = [];
      collectStringValues(messages, "", hits);
      for (const { path, value } of hits) {
        if (ALLOWED_INGREDIENT.test(value)) continue;
        assert.doesNotMatch(
          value,
          DISALLOWED_BETA,
          `${locale} ${path} still contains Beta: ${JSON.stringify(value)}`,
        );
      }
    });
  }
});