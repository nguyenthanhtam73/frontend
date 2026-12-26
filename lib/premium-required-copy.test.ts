import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ApiError } from "@/lib/api-client";
import { getApiErrorMessage } from "@/lib/api-envelope";
import { setNetErrorCopy, type NetErrorCopyKey } from "@/lib/toast-bridge";
import en from "@/messages/en.json";
import vi from "@/messages/vi.json";

describe("plan-gate and login error copy", () => {
  it("replaces the server's premium_required text with the active locale's copy", () => {
    const err = new ApiError("forbidden", {
      status: 403,
      code: "premium_required",
      serverMessage: "premium_required",
    });
    for (const messages of [vi, en]) {
      const copy = { premium_required: messages.netError.premiumRequired } as Record<NetErrorCopyKey, string>;
      setNetErrorCopy(copy);
      assert.equal(err.userMessage(), messages.netError.premiumRequired);
    }
  });

  it("keeps the server message for other errors", () => {
    const err = new ApiError("api", { status: 400, code: "invalid_input", serverMessage: "Thiếu tên bước." });
    assert.equal(err.userMessage(), "Thiếu tên bước.");
  });

  it("does not append the error code to the login message", () => {
    const body = { error: { code: "invalid_credentials", message: "Sai email hoặc mật khẩu." } };
    assert.equal(getApiErrorMessage(body, "fallback"), "Sai email hoặc mật khẩu.");
    assert.equal(getApiErrorMessage({ error: { code: "internal_error" } }, "fallback"), "fallback");
  });
});
