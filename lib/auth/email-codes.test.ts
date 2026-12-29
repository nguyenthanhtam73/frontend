import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { extractCode, formatClock, formatWait, newPasswordIssue } from "./email-codes";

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

  it("says how long to wait", () => {
    assert.equal(formatClock(60), "1:00");
    assert.equal(formatClock(9), "0:09");
    assert.equal(formatWait(30, "vi"), "30 giây");
    assert.equal(formatWait(299, "vi"), "5 phút");
    assert.equal(formatWait(7200, "en"), "2 hours");
  });
});
