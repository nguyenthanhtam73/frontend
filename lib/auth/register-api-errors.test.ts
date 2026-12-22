import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { mapRegisterApiErrors } from "./register-api-errors";

const messages = {
  generic: "generic",
  invalidEmail: "bad-email",
  invalidEmailAscii: "bad-ascii",
  invalidPassword: "bad-password",
  missingFields: "missing",
};

describe("mapRegisterApiErrors", () => {
  it("never appends English error codes", () => {
    const mapped = mapRegisterApiErrors(400, {
      success: false,
      error: {
        code: "invalid_input",
        message: "Có lỗi xảy ra. Bạn thử lại giúp mình nhé.",
      },
    }, messages);
    assert.ok(!JSON.stringify(mapped).includes("invalid_input"));
    assert.equal(mapped.form, "generic");
  });

  it("maps invalid_email to the email field", () => {
    const mapped = mapRegisterApiErrors(
      400,
      { error: { code: "invalid_email", message: "email bad" } },
      messages,
    );
    assert.equal(mapped.email, "bad-email");
    assert.equal(mapped.form, undefined);
  });

  it("maps password-related invalid_input to the password field", () => {
    const mapped = mapRegisterApiErrors(
      400,
      { error: { code: "invalid_input", message: "password too short" } },
      messages,
    );
    assert.equal(mapped.password, "bad-password");
  });

  it("maps combined missing fields", () => {
    const mapped = mapRegisterApiErrors(
      400,
      { error: { code: "invalid_input", message: "email and password are required" } },
      messages,
    );
    assert.equal(mapped.form, "missing");
  });
});