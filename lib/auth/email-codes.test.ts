import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { SIGN_IN_HELP_BY_EMAIL } from "@/lib/config";

import {
  extractCode,
  formatClock,
  formatWait,
  newPasswordIssue,
  rejectedPasswordIssue,
  retryAfterFromAuthError,
  supportEmailAddress,
} from "./email-codes";

describe("emailed codes", () => {
  it("reads the code out of whatever was pasted or autofilled", () => {
    assert.equal(extractCode("048213"), "048213");
    assert.equal(extractCode(" 048 213 "), "048213");
    assert.equal(extractCode("048-213"), "048213");
    assert.equal(extractCode("Mã đăng nhập: 048213. Hết hạn sau 10 phút."), "048213");
    assert.equal(extractCode("1234"), "1234");
    assert.equal(extractCode("1234567"), "123456");
    assert.equal(extractCode("abc"), "");
  });

  it("checks a new password the way the API does", () => {
    assert.equal(newPasswordIssue("1234567"), "short");
    assert.equal(newPasswordIssue("  1234567  "), "short");
    assert.equal(newPasswordIssue("12345678"), null);
    assert.equal(newPasswordIssue("a".repeat(72)), null);
    assert.equal(newPasswordIssue("ậ".repeat(25)), "long");
  });

  it("tells a refused long password from a short one", () => {
    assert.equal(rejectedPasswordIssue("a".repeat(73)), "long");
    assert.equal(rejectedPasswordIssue("mat-khau-moi"), "short");
  });

  it("offers no support email while the inbox is broken", () => {
    assert.equal(SIGN_IN_HELP_BY_EMAIL, false);
    assert.equal(supportEmailAddress(undefined, "support@dadiary.vn"), null);
    assert.equal(supportEmailAddress(true, "support@dadiary.vn"), "support@dadiary.vn");
    assert.equal(supportEmailAddress(true, "pending-support-email@dadiary.vn"), null);
  });

  it("says how long to wait", () => {
    assert.equal(formatClock(60), "1:00");
    assert.equal(formatClock(9), "0:09");
    assert.equal(formatWait(30, "vi"), "30 giây");
    assert.equal(formatWait(299, "vi"), "5 phút");
    assert.equal(formatWait(7200, "en"), "2 hours");
  });

  it("reads retry_after_seconds, then Retry-After, then 60s for email_send_failed", () => {
    assert.equal(retryAfterFromAuthError({ retry_after_seconds: 90 }, null), 90);
    assert.equal(retryAfterFromAuthError(undefined, "45"), 45);
    assert.equal(retryAfterFromAuthError({ code: "email_send_failed" }, null), 60);
    assert.equal(retryAfterFromAuthError({ code: "rate_limited" }, null), null);
  });
});
