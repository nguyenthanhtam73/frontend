import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isValidRegisterPassword } from "./register-validation";

describe("register password validation", () => {
  it("requires at least 8 non-trimmed characters", () => {
    assert.equal(isValidRegisterPassword("12345678"), true);
    assert.equal(isValidRegisterPassword(" 12345678 "), true);
    assert.equal(isValidRegisterPassword("1234567 "), false);
    assert.equal(isValidRegisterPassword("       "), false);
    assert.equal(isValidRegisterPassword("abcd1234"), true);
  });
});