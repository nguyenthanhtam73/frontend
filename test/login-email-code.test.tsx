import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { NextIntlClientProvider } from "next-intl";
import { useState } from "react";
import { createRoot, type Root } from "react-dom/client";

import LoginPage from "@/app/[locale]/(marketing)/login/page";
import { ToastProvider } from "@/hooks/use-toast";
import { AUTH_REFRESH_STORAGE_KEY, AUTH_TOKEN_STORAGE_KEY, setAuthTokens } from "@/lib/auth-token";
import en from "@/messages/en.json";
import vi from "@/messages/vi.json";

import { byTestId, click, installMiniDom, settle, type MiniNode } from "./mini-dom";
import { findAll } from "./react-tree";
import { until } from "./routine-harness";

type Reply = { status: number; data?: unknown; code?: string; retryAfter?: number };
type Call = { path: string; body: Record<string, string> };

const PENDING_KEY = "dadiary_email_code_login";
const PASSWORD_SUB = "Dùng email và mật khẩu để ghi nhật ký da và lưu hồ sơ.";
const CODE_SUB = "Dùng mật khẩu hoặc mã gửi qua email.";

let root: Root | null = null;
let host: MiniNode;
let pushed: string[] = [];
let calls: Call[] = [];
let methods: Reply | "offline";
let replies: Record<string, Reply> = {};
let setQuery: (search: string) => void = () => {};

const enabled: Reply = {
  status: 200,
  data: {
    password: true,
    email_code: true,
    password_reset: true,
    code_length: 6,
    code_ttl_seconds: 600,
    resend_cooldown_seconds: 60,
  },
};

const session: Reply = {
  status: 200,
  data: {
    tokens: { access_token: "access", refresh_token: "refresh" },
    user: { id: "u1", onboarding_completed: true },
  },
};

const router = {
  push: (href: string) => void pushed.push(href),
  replace() {},
  refresh() {},
  back() {},
  forward() {},
  prefetch() {},
};

// Never restored: a late effect must not reach the real API.
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const path = String(input).replace(/^.*\/api\/v1\//, "");
  if (init?.method === "POST") calls.push({ path, body: JSON.parse(String(init.body)) });
  const reply = path === "auth/methods" ? methods : (replies[path] ?? { status: 200, data: {} });
  if (reply === "offline") throw new TypeError("offline");
  const ok = reply.status < 400;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (!ok && reply.retryAfter != null) headers["Retry-After"] = String(reply.retryAfter);
  return new Response(
    JSON.stringify(
      ok
        ? { success: true, data: reply.data }
        : {
            success: false,
            error: {
              code: reply.code,
              message: "máy chủ",
              ...(reply.retryAfter != null ? { retry_after_seconds: reply.retryAfter } : {}),
            },
          },
    ),
    { status: reply.status, headers },
  );
}) as typeof fetch;

/** `history.pushState` drives `useSearchParams` in the app; do the same here. */
function Page({ search }: { search: string }) {
  const [query, set] = useState(search);
  setQuery = set;
  return (
    <SearchParamsContext.Provider value={new URLSearchParams(query)}>
      <LoginPage />
    </SearchParamsContext.Provider>
  );
}

/** A fresh document. `pending` is what a reload would find in the tab's storage. */
async function open(search = "", pending?: string, locale: "vi" | "en" = "vi"): Promise<void> {
  host = installMiniDom(search);
  if (pending) sessionStorage.setItem(PENDING_KEY, pending);
  const go = (url: string) => {
    const next = url.split("?")[1] ?? "";
    Object.assign(globalThis.location, { search: next ? `?${next}` : "" });
    setQuery(next);
  };
  const location = { pathname: "/login", search: search ? `?${search}` : "" };
  const history = {
    pushState: (_: unknown, __: string, url: string) => go(url),
    replaceState: (_: unknown, __: string, url: string) => go(url),
    back: () => go("/login"),
  };
  Object.defineProperty(globalThis, "location", { configurable: true, writable: true, value: location });
  Object.defineProperty(globalThis, "history", { configurable: true, writable: true, value: history });
  Object.assign(globalThis, { dispatchEvent: () => true });
  root = createRoot(host as unknown as HTMLElement);
  root.render(
    <AppRouterContext.Provider value={router}>
      <NextIntlClientProvider
        locale={locale}
        messages={locale === "en" ? en : vi}
        timeZone="Asia/Ho_Chi_Minh"
      >
        <ToastProvider>
          <Page search={search} />
        </ToastProvider>
      </NextIntlClientProvider>
    </AppRouterContext.Provider>,
  );
  await settle();
}

const shown = (testId: string) => byTestId(host, testId) != null;
const appears = (testId: string) => until(() => shown(testId), testId);

function type(testId: string, value: string): void {
  const onChange = byTestId(host, testId)!.onChange as (e: unknown) => void;
  onChange({ target: { value } });
}

function submit(testId: string): void {
  (byTestId(host, testId)!.onSubmit as (e: { preventDefault(): void }) => void)({
    preventDefault() {},
  });
}

const errorCode = () => byTestId(host, "auth-flow-error")?.["data-code"];
/** React rewrites a text node through `nodeValue`, which the mini DOM does not mirror. */
const texts = (node: MiniNode): string =>
  node.nodeName === "#text"
    ? String(node.nodeValue ?? node.textContent)
    : node.childNodes.length
      ? node.childNodes.map(texts).join("")
      : String(node.textContent ?? "");

async function toCodeStep(testId: "login-email-code" | "login-forgot"): Promise<void> {
  await open();
  await appears(testId);
  click(host, testId);
  await appears("auth-flow-email");
  type("auth-flow-email", " lan@example.com ");
  await settle();
  submit("auth-flow-email-form");
  await appears("auth-code-input");
}

describe("login by email code and forgot password", { concurrency: false }, () => {
  afterEach(() => {
    root?.unmount();
    root = null;
    pushed = [];
    calls = [];
    replies = {};
  });

  for (const [name, reply] of [
    ["404s", { status: 404, code: "not_found" }],
    ["fails", "offline"],
  ] as const) {
    it(`keeps today's login page when /auth/methods ${name}`, async () => {
      methods = reply;
      for (const search of ["", "mode=forgot", "mode=email-code"]) {
        await open(search);
        assert.equal(findAll(host, ({ node }) => node.nodeName === "FORM").length, 1);
        assert.equal(shown("login-email-code"), false);
        assert.equal(shown("login-forgot"), false);
        assert.ok(texts(host).includes(PASSWORD_SUB));
        root!.unmount();
      }
    });
  }

  it("offers support instead of a reset when reset is off", async () => {
    methods = { status: 200, data: { email_code: false, password_reset: false } };
    await open();
    await appears("login-forgot");
    assert.equal(shown("login-email-code"), false);
    assert.ok(texts(host).includes(PASSWORD_SUB));
    click(host, "login-forgot");
    await appears("auth-support");
    assert.match(texts(host), /Nhắn trên Facebook/);
    assert.doesNotMatch(texts(host), /pending-support-email|xoá tài khoản/i);
    assert.equal(shown("auth-flow-email"), false);
  });

  it("gives forgot-password a 44px tap target when email codes are enabled", async () => {
    methods = enabled;
    await open();
    assert.match(String(byTestId(host, "login-forgot")!.className), /min-h-11/);
  });

  it("signs in with a code like a password login, honouring next", async () => {
    methods = enabled;
    replies["auth/email-code/login"] = session;
    await open("next=/pricing");
    await appears("login-email-code");
    assert.ok(texts(host).includes(CODE_SUB));
    click(host, "login-email-code");
    await appears("auth-flow-email");
    assert.equal(globalThis.location.search, "?next=%2Fpricing&mode=email-code");
    type("auth-flow-email", " lan@example.com ");
    await settle();
    submit("auth-flow-email-form");
    await appears("auth-code-input");
    const input = byTestId(host, "auth-code-input")!;
    assert.match(String(byTestId(host, "auth-flow-change-email")!.className), /min-h-11/);
    assert.equal(input.autoComplete, "one-time-code");
    assert.equal(input.inputMode, "numeric");
    assert.equal(input.maxLength, undefined);
    assert.match(texts(host), /Tiếp tục với lan@example\.com/);
    assert.match(
      texts(host),
      /Nếu email này có tài khoản, mã sẽ tới trong 1–2 phút\. Chưa thấy thì bấm Gửi lại\./,
    );
    assert.equal(byTestId(host, "auth-flow-resend")!.disabled, true);
    assert.match(texts(host), /Gửi lại mã sau (1:00|0:59)/);

    type("auth-code-input", "Mã: 048 213");
    await until(() => pushed.length > 0, "navigation");
    assert.deepEqual(pushed, ["/pricing"]);
    assert.deepEqual(calls, [
      { path: "auth/email-code/request", body: { email: "lan@example.com", locale: "vi" } },
      { path: "auth/email-code/login", body: { email: "lan@example.com", code: "048213" } },
    ]);
    assert.equal(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY), "access");
    assert.equal(localStorage.getItem(AUTH_REFRESH_STORAGE_KEY), "refresh");
  });

  it("clears a wrong code, then locks the boxes after too many", async () => {
    methods = enabled;
    await toCodeStep("login-email-code");
    replies["auth/email-code/login"] = { status: 400, code: "invalid_code" };
    type("auth-code-input", "111111");
    await until(() => errorCode() === "invalid_code", "wrong code");
    assert.equal(byTestId(host, "auth-code-input")!.value, "");
    assert.match(texts(host), /Mã chưa đúng hoặc đã hết hạn/);
    assert.doesNotMatch(texts(host), /máy chủ/);

    replies["auth/email-code/login"] = { status: 429, code: "code_attempts_exceeded" };
    type("auth-code-input", "222222");
    await until(() => errorCode() === "code_attempts_exceeded", "attempts");
    assert.equal(byTestId(host, "auth-code-input")!.disabled, true);
    assert.equal(shown("auth-flow-submit"), false);
    assert.match(texts(host), /Bạn gửi mã mới nhé/);
  });

  it("always offers the password from the login code screen", async () => {
    methods = enabled;
    await toCodeStep("login-email-code");
    click(host, "auth-flow-use-password");
    await until(() => byTestId(host, "login-email-code") != null, "password form");
    const field = findAll(host, ({ props }) => props.id === "login-email")[0];
    assert.equal(field?.props.value, "lan@example.com");
    assert.equal(globalThis.location.search, "");
  });

  for (const [code, message, offersPassword] of [
    ["code_rate_limited", /Đợi 1 giờ rồi thử lại/, true],
    ["rate_limited", /hơi nhiều lần/, true],
    ["code_daily_limit", /hết lượt gửi mã/, true],
    ["email_code_unavailable", /chưa gửi được mã qua email/, true],
    ["database_unavailable", /Máy chủ đang bận/, false],
    ["invalid_email", /Email chưa đúng/, false],
    ["invalid_json", /Chưa thành công/, false],
  ] as const) {
    it(`says ${code} in plain words`, async () => {
      methods = enabled;
      replies["auth/email-code/request"] = { status: 429, code, retryAfter: code === "code_rate_limited" ? 3600 : undefined };
      await open("mode=email-code");
      await appears("auth-flow-email");
      type("auth-flow-email", "lan@example.com");
      await settle();
      submit("auth-flow-email-form");
      await until(() => errorCode() === code, code);
      assert.match(texts(host), message);
      assert.equal(shown("auth-code-input"), false);
      assert.equal(shown("auth-flow-use-password"), offersPassword);
    });
  }

  it("shows email_send_failed with countdown, then re-enables send", async () => {
    methods = enabled;
    replies["auth/email-code/request"] = {
      status: 503,
      code: "email_send_failed",
      retryAfter: 2,
    };
    await open("mode=email-code");
    await appears("auth-flow-email");
    type("auth-flow-email", "lan@example.com");
    await settle();
    submit("auth-flow-email-form");
    await until(() => errorCode() === "email_send_failed", "provider down");
    assert.match(texts(host), /Chưa gửi được mã, thử lại sau ít phút nhé/);
    assert.equal(byTestId(host, "auth-flow-send")!.disabled, true);
    assert.match(texts(host), /Thử lại sau 0:0[12]/);
    await until(() => !byTestId(host, "auth-flow-send")!.disabled, "send enabled", 5000);
  });

  it("falls back to Retry-After when retry_after_seconds is missing", async () => {
    methods = enabled;
    const orig = globalThis.fetch;
    try {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = String(input).replace(/^.*\/api\/v1\//, "");
        if (path === "auth/email-code/request" && init?.method === "POST") {
          return new Response(
            JSON.stringify({
              success: false,
              error: { code: "email_send_failed", message: "down" },
            }),
            { status: 503, headers: { "Content-Type": "application/json", "Retry-After": "75" } },
          );
        }
        return orig(input, init);
      }) as typeof fetch;
      await open("mode=email-code");
      await appears("auth-flow-email");
      type("auth-flow-email", "lan@example.com");
      await settle();
      submit("auth-flow-email-form");
      await until(() => errorCode() === "email_send_failed", "header retry");
      assert.match(texts(host), /Thử lại sau 1:1[45]/);
    } finally {
      globalThis.fetch = orig;
    }
  });

  it("shows neutral delivery copy in English", async () => {
    methods = enabled;
    await open("mode=email-code", undefined, "en");
    await appears("auth-flow-email");
    type("auth-flow-email", "lan@example.com");
    await settle();
    submit("auth-flow-email-form");
    await appears("auth-code-input");
    assert.match(
      texts(host),
      /If this email has an account, the code will arrive in 1–2 minutes\. Not there yet\? Tap Resend\./,
    );
  });

  it("shows the same provider error on forgot-password send", async () => {
    methods = enabled;
    replies["auth/password-reset/request"] = {
      status: 503,
      code: "email_send_failed",
      retryAfter: 90,
    };
    await open("mode=forgot");
    await appears("auth-flow-email");
    type("auth-flow-email", "lan@example.com");
    await settle();
    submit("auth-flow-email-form");
    await until(() => errorCode() === "email_send_failed", "forgot provider down");
    assert.match(texts(host), /Chưa gửi được mã, thử lại sau ít phút nhé/);
    assert.equal(byTestId(host, "auth-flow-send")!.disabled, true);
    assert.match(texts(host), /Thử lại sau 1:3[01]/);
  });

  it("moves on to the code step on cooldown", async () => {
    methods = enabled;
    replies["auth/email-code/request"] = { status: 429, code: "code_cooldown", retryAfter: 30 };
    await toCodeStep("login-email-code");
    assert.equal(errorCode(), undefined);
    await until(() => /Gửi lại mã sau 0:(30|29)/.test(texts(host)), "cooldown countdown");
  });

  it("resets the password, drops old tokens, then signs in", async () => {
    methods = enabled;
    replies["auth/password-reset/confirm"] = { status: 200, data: { password_reset: true } };
    replies["auth/login"] = session;
    await toCodeStep("login-forgot");
    setAuthTokens("old-access", "old-refresh", { emit: false });

    type("auth-code-input", "048213");
    type("auth-flow-password", "ngan");
    await settle();
    submit("auth-flow-code-form");
    await until(() => /Ít nhất 8 ký tự/.test(texts(host)), "short password");
    assert.equal(calls.some((c) => c.path === "auth/password-reset/confirm"), false);

    assert.equal(byTestId(host, "auth-flow-password")!.type, "password");
    click(host, "auth-flow-password-toggle");
    await until(() => byTestId(host, "auth-flow-password")!.type === "text", "shown");

    type("auth-flow-password", "mat-khau-moi");
    await settle();
    submit("auth-flow-code-form");
    await appears("auth-flow-enter");
    assert.equal(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY), null);
    assert.equal(localStorage.getItem(AUTH_REFRESH_STORAGE_KEY), null);
    assert.deepEqual(calls.at(-1), {
      path: "auth/password-reset/confirm",
      body: { email: "lan@example.com", code: "048213", new_password: "mat-khau-moi" },
    });

    click(host, "auth-flow-enter");
    await until(() => pushed.length > 0, "navigation");
    assert.deepEqual(pushed, ["/check-in"]);
    assert.deepEqual(calls.at(-1), {
      path: "auth/login",
      body: { email: "lan@example.com", password: "mat-khau-moi" },
    });
    assert.equal(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY), "access");
  });

  it("offers password and Facebook when reset hits a limit", async () => {
    methods = enabled;
    replies["auth/password-reset/request"] = { status: 429, code: "code_daily_limit", retryAfter: 3600 };
    await open("mode=forgot");
    await appears("auth-flow-email");
    assert.equal(shown("auth-flow-use-password"), false);
    type("auth-flow-email", "lan@example.com");
    await settle();
    submit("auth-flow-email-form");
    await appears("auth-flow-use-password");
    assert.equal(shown("auth-support"), true);
    assert.match(texts(host), /Nhắn trên Facebook/);
    assert.equal(findAll(host, ({ props }) => String(props.href).startsWith("mailto:")).length, 0);
  });

  it("names the account for password managers and says which way a password is wrong", async () => {
    methods = enabled;
    replies["auth/password-reset/confirm"] = { status: 400, code: "invalid_password" };
    await toCodeStep("login-forgot");
    assert.equal(shown("auth-flow-use-password"), false);
    const username = findAll(host, ({ props }) => props.autoComplete === "username");
    assert.equal(username.length, 1);
    assert.equal(username[0]!.props.value, "lan@example.com");
    assert.equal(username[0]!.props.hidden, true);

    const confirms = () => calls.filter((c) => c.path === "auth/password-reset/confirm").length;
    type("auth-code-input", "048213");
    type("auth-flow-password", "a".repeat(73));
    await settle();
    submit("auth-flow-code-form");
    await until(() => /Mật khẩu dài quá/.test(texts(host)), "long password");
    assert.equal(confirms(), 0);

    // JavaScript trims a byte-order mark and Go does not, so only the API sees the excess.
    type("auth-flow-password", `\uFEFF${"a".repeat(72)}`);
    await settle();
    submit("auth-flow-code-form");
    await until(() => confirms() === 1, "long password sent");
    await until(() => /Mật khẩu dài quá/.test(texts(host)), "long password refused");

    type("auth-flow-password", "mat-khau-moi");
    await settle();
    submit("auth-flow-code-form");
    await until(() => confirms() === 2, "password sent");
    await until(() => /Ít nhất 8 ký tự/.test(texts(host)), "short password refused");
    assert.doesNotMatch(texts(host), /Mật khẩu dài quá/);
  });

  it("keeps the code step across a reload, until the email is changed", async () => {
    methods = enabled;
    await toCodeStep("login-email-code");
    const stored = sessionStorage.getItem(PENDING_KEY)!;
    root!.unmount();

    await open("mode=email-code", stored);
    await appears("auth-code-input");
    assert.match(texts(host), /lan@example\.com/);
    click(host, "auth-flow-change-email");
    await appears("auth-flow-email");
    assert.equal(sessionStorage.getItem(PENDING_KEY), null);
  });
});
