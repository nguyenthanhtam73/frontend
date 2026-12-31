import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

describe("email code flow mobile UX", () => {
  it("styles change-email and delivery hint for tap target and contrast", () => {
    const flow = readFileSync(path.join(ROOT, "components/auth/email-code-flow.tsx"), "utf8");
    const login = readFileSync(
      path.join(ROOT, "app/[locale]/(marketing)/login/page.tsx"),
      "utf8",
    );
    assert.match(flow, /data-testid="auth-flow-change-email"[\s\S]*min-h-11/);
    assert.match(flow, /data-testid="auth-flow-code-delivery-hint"[\s\S]*text-foreground\/75/);
    assert.match(flow, /setTimeout[\s\S]*codeRef\.current\?\.focus/);
    assert.match(flow, /auth-flow-submit[\s\S]*scroll-mt-28/);
    assert.match(login, /data-testid="login-forgot"[\s\S]*min-h-11/);
  });
});