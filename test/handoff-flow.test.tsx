import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { NextIntlClientProvider } from "next-intl";
import { createRoot, type Root } from "react-dom/client";
import type { ReactNode } from "react";

import { HandoffFlow } from "@/components/handoff/handoff-flow";
import { HANDOFF_DISMISS_KEY, HandoffPrompt } from "@/components/handoff/handoff-prompt";
import { getAccessToken, getRefreshToken, setAuthTokens } from "@/lib/auth-token";
import { HANDOFF_TEST_STORAGE_KEY } from "@/lib/handoff/rollout";
import { resetHandoffTokenForTest } from "@/lib/handoff/token";
import { useAuthStore } from "@/lib/stores/auth-store";
import { checkPushSupport } from "@/lib/web-push";
import vi from "@/messages/vi.json";

import { byTestId, click, installMiniDom, settle, type MiniNode } from "./mini-dom";
import { findAll } from "./react-tree";
import { until } from "./routine-harness";

const ZALO =
  "Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/128.0 Mobile Safari/537.36 Zalo android/24110";
const CHROME =
  "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Mobile Safari/537.36";
const TOKEN = "T0ken_".repeat(7) + "x";

type Call = { path: string; body: Record<string, unknown>; bearer: string | null };
type Reply = { status: number; data?: unknown; code?: string };

let calls: Call[] = [];
let routes: Record<string, () => Reply> = {};
let went: string[] = [];
let root: Root | null = null;
let host: MiniNode;

// Never restored: a late effect must not reach the real API.
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const path = String(input).split("/api/v1")[1] ?? String(input);
  const headers = (init?.headers ?? {}) as Record<string, string>;
  calls.push({
    path,
    body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {},
    bearer: headers.Authorization ?? null,
  });
  const reply = routes[path]?.() ?? { status: 404 };
  return new Response(
    JSON.stringify({
      success: reply.status < 400,
      data: reply.data,
      error: reply.code ? { code: reply.code } : undefined,
    }),
    { status: reply.status, headers: { "Content-Type": "application/json" } },
  );
}) as typeof fetch;

function install({
  ua,
  href,
  rollout = false,
}: {
  ua: string;
  href: string;
  rollout?: boolean;
}): void {
  host = installMiniDom();
  calls = [];
  went = [];
  resetHandoffTokenForTest();
  if (rollout) localStorage.setItem(HANDOFF_TEST_STORAGE_KEY, "1");
  else localStorage.removeItem(HANDOFF_TEST_STORAGE_KEY);
  useAuthStore.setState({ user: null, loading: false });
  const url = new URL(href);
  const location = {
    href: url.href,
    origin: url.origin,
    pathname: url.pathname,
    search: url.search,
    hash: url.hash,
    assign: (to: string) => void went.push(to),
    replace: (to: string) => void went.push(to),
  };
  const history = {
    replaceState: (_s: unknown, _t: string, to: string) => {
      const next = new URL(to, url.origin);
      Object.assign(location, {
        href: next.href,
        pathname: next.pathname,
        search: next.search,
        hash: next.hash,
      });
    },
  };
  const define = (name: string, value: unknown) =>
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  define("location", location);
  define("history", history);
  define("navigator", { userAgent: ua, language: "vi" });
  define("matchMedia", (query: string) => ({ matches: query.includes("display-mode: browser") }));
  define("dispatchEvent", () => true);
}

function mount(node: ReactNode): void {
  root = createRoot(host as unknown as HTMLElement);
  root.render(
    <PathnameContext.Provider value="/handoff">
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        {node}
      </NextIntlClientProvider>
    </PathnameContext.Provider>,
  );
}

const shown = (testId: string) => byTestId(host, testId) != null;
const see = (testId: string) => until(() => shown(testId), testId);
const email = () => findAll(host, ({ props }) => props["data-testid"] === "handoff-email").map((n) => n.props.children);

const preview = (current_account: "none" | "same" | "other", same_network = true) => () => ({
  status: 200,
  data: { email_masked: "n***@gmail.com", expires_in: 100, return_path: "/progress", current_account, same_network },
});
const exchanged = () => ({
  status: 200,
  data: {
    tokens: { access_token: "new-access", refresh_token: "new-refresh" },
    user: { id: "u2", email: "new@gmail.com" },
    return_path: "/progress",
  },
});

describe("handoff", { concurrency: false }, () => {
  afterEach(async () => {
    root?.unmount();
    root = null;
    await settle(() => true);
  });

  it("in Zalo: mints with the current session and puts the token only in the fragment", async () => {
    install({ ua: ZALO, href: "https://dadiary.vn/handoff?next=%2Fcheck-in", rollout: true });
    setAuthTokens("access", "refresh", { emit: false });
    routes = { "/auth/handoff": () => ({ status: 201, data: { handoff_token: TOKEN, expires_in: 120 } }) };
    mount(<HandoffFlow />);
    await see("handoff-warning");

    assert.deepEqual(calls, [
      { path: "/auth/handoff", body: { refresh_token: "refresh", return_path: "/check-in" }, bearer: "Bearer access" },
    ]);
    assert.equal(location.hash, `#t=${TOKEN}`);
    assert.equal(location.search, "?next=%2Fcheck-in");
    assert.equal(
      byTestId(host, "handoff-open") && (byTestId(host, "handoff-open") as { href?: string }).href,
      `intent://dadiary.vn/handoff?t=${TOKEN}#Intent;scheme=https;package=com.android.chrome;end`,
    );

    click(host, "handoff-later");
    assert.deepEqual(went, ["/check-in"]);
    assert.equal(location.hash, "", "token leaves the URL before the next page");
  });

  it("in Zalo: a refused or missing endpoint falls back to steps and a plain link", async () => {
    install({ ua: ZALO, href: "https://dadiary.vn/handoff?next=%2Fcheck-in", rollout: true });
    setAuthTokens("access", "refresh", { emit: false });
    routes = {};
    mount(<HandoffFlow />);
    await see("handoff-copy");

    assert.equal(shown("handoff-guide"), true);
    assert.equal(shown("handoff-warning"), false);
    assert.equal(location.hash, "");
  });

  it("in Zalo while signed out: passes a received token on without spending it", async () => {
    install({ ua: ZALO, href: `https://dadiary.vn/handoff#t=${TOKEN}` });
    routes = {};
    mount(<HandoffFlow />);
    await see("handoff-copy");
    assert.deepEqual(calls, []);
    assert.equal(location.hash, `#t=${TOKEN}`);
  });

  it("in Chrome: shows the masked email and signs in only after a tap", async () => {
    install({ ua: CHROME, href: `https://dadiary.vn/handoff?t=${TOKEN}` });
    routes = { "/auth/handoff/preview": preview("none", false), "/auth/handoff/exchange": exchanged };
    mount(<HandoffFlow />);
    await see("handoff-confirm-none");

    assert.equal(location.href, "https://dadiary.vn/handoff", "token stripped");
    assert.deepEqual(email(), ["n***@gmail.com"]);
    assert.equal(shown("handoff-other-network"), true);
    assert.deepEqual(calls.map((c) => c.path), ["/auth/handoff/preview"]);
    assert.equal(getRefreshToken(), null);

    click(host, "handoff-confirm");
    await see("handoff-continue");
    assert.deepEqual(calls[1]!.body, { token: TOKEN, confirm: true, replace_account: false });
    assert.equal(getRefreshToken(), "new-refresh");
    assert.equal(useAuthStore.getState().user?.id, "u2");

    click(host, "handoff-continue");
    assert.deepEqual(went, ["/progress"]);
  });

  it("with another account: asks, then logs the old one out before storing the new tokens", async () => {
    install({ ua: CHROME, href: `https://dadiary.vn/handoff#t=${TOKEN}` });
    setAuthTokens("old-access", "old-refresh", { emit: false });
    routes = {
      "/auth/handoff/preview": preview("other"),
      "/auth/handoff/exchange": exchanged,
      "/auth/logout": () => ({ status: 200 }),
      "/me": () => ({ status: 200, data: { id: "u1", email: "old@gmail.com" } }),
    };
    mount(<HandoffFlow />);
    await see("handoff-confirm-other");
    await until(() => email().length === 2, "current email");
    assert.deepEqual(email(), ["old@gmail.com", "n***@gmail.com"]);
    assert.equal(calls.find((c) => c.path === "/auth/handoff/preview")!.bearer, "Bearer old-access");

    click(host, "handoff-confirm");
    await see("handoff-continue");

    const paths = calls.map((c) => c.path);
    assert.ok(paths.indexOf("/auth/logout") > paths.indexOf("/auth/handoff/exchange"));
    assert.equal(calls.find((c) => c.path === "/auth/handoff/exchange")!.body.replace_account, true);
    assert.deepEqual(calls.find((c) => c.path === "/auth/logout")!.body, { refresh_token: "old-refresh" });
    assert.equal(getAccessToken(), "new-access");
    assert.equal(getRefreshToken(), "new-refresh");
  });

  it("keeping the current account spends nothing", async () => {
    install({ ua: CHROME, href: `https://dadiary.vn/handoff#t=${TOKEN}` });
    setAuthTokens("old-access", "old-refresh", { emit: false });
    routes = { "/auth/handoff/preview": preview("other") };
    mount(<HandoffFlow />);
    await see("handoff-decline");
    click(host, "handoff-decline");
    assert.deepEqual(went, ["/check-in"]);
    assert.equal(calls.some((c) => c.path === "/auth/handoff/exchange"), false);
    assert.equal(getRefreshToken(), "old-refresh");
  });

  it("shows expired for a spent link and unavailable when the backend has no handoff", async () => {
    install({ ua: CHROME, href: `https://dadiary.vn/handoff#t=${TOKEN}` });
    routes = { "/auth/handoff/preview": () => ({ status: 400, code: "handoff_invalid" }) };
    mount(<HandoffFlow />);
    await see("handoff-expired");
    root!.unmount();

    install({ ua: CHROME, href: `https://dadiary.vn/handoff#t=${TOKEN}` });
    routes = {};
    mount(<HandoffFlow />);
    await see("handoff-unavailable");
    click(host, "handoff-leave");
    assert.deepEqual(went, ["/login?next=%2Fcheck-in"]);
  });

  it("prompts only inside an in-app browser, and remembers 'later'", async () => {
    routes = { "/auth/handoff/preview": () => ({ status: 400, code: "handoff_invalid" }) };

    install({ ua: CHROME, href: "https://dadiary.vn/check-in" });
    setAuthTokens("access", "refresh", { emit: false });
    mount(<HandoffPrompt returnPath="/check-in" />);
    await settle(() => shown("handoff-prompt"));
    assert.equal(shown("handoff-prompt"), false);
    root!.unmount();

    install({ ua: ZALO, href: "https://dadiary.vn/check-in", rollout: true });
    setAuthTokens("access", "refresh", { emit: false });
    Object.assign(globalThis, { isSecureContext: true });
    assert.deepEqual(checkPushSupport(), { ok: false, reason: "unsupported" });
    mount(<HandoffPrompt returnPath="/check-in" />);
    await see("handoff-prompt");
    click(host, "handoff-prompt-open");
    assert.deepEqual(went, ["/handoff?next=%2Fcheck-in"]);
    click(host, "handoff-prompt-dismiss");
    await settle(() => !shown("handoff-prompt"));
    assert.equal(shown("handoff-prompt"), false);
    assert.equal(localStorage.getItem(HANDOFF_DISMISS_KEY), "1");
  });

  it("receive works while the rollout gate is off", async () => {
    install({ ua: CHROME, href: `https://dadiary.vn/handoff#t=${TOKEN}`, rollout: false });
    routes = { "/auth/handoff/preview": preview("none"), "/auth/handoff/exchange": exchanged };
    mount(<HandoffFlow />);
    await see("handoff-confirm-none");
    assert.equal(calls.some((c) => c.path === "/auth/handoff"), false);
  });

  it("with gate off: no mint on the send page", async () => {
    install({ ua: ZALO, href: "https://dadiary.vn/handoff?next=%2Fcheck-in", rollout: false });
    setAuthTokens("access", "refresh", { emit: false });
    routes = { "/auth/handoff": () => ({ status: 201, data: { handoff_token: TOKEN, expires_in: 120 } }) };
    mount(<HandoffFlow />);
    await see("handoff-copy");
    assert.equal(calls.some((c) => c.path === "/auth/handoff"), false);
    assert.equal(shown("handoff-warning"), false);
  });

  it("does not prompt when the endpoint is missing", async () => {
    install({ ua: ZALO, href: "https://dadiary.vn/check-in", rollout: true });
    setAuthTokens("access", "refresh", { emit: false });
    routes = {};
    mount(<HandoffPrompt returnPath="/check-in" />);
    await settle(() => calls.length > 0);
    await settle();
    assert.equal(shown("handoff-prompt"), false);
  });

  it("does not prompt when the gate is off", async () => {
    routes = { "/auth/handoff/preview": () => ({ status: 400, code: "handoff_invalid" }) };
    install({ ua: ZALO, href: "https://dadiary.vn/check-in", rollout: false });
    setAuthTokens("access", "refresh", { emit: false });
    mount(<HandoffPrompt returnPath="/check-in" />);
    await settle();
    assert.equal(shown("handoff-prompt"), false);
    assert.equal(calls.length, 0);
  });
});
