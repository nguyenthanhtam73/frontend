import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { NextIntlClientProvider } from "next-intl";
import { createRoot, type Root } from "react-dom/client";

import LoginPage from "@/app/[locale]/(marketing)/login/page";
import { CheckInForm } from "@/components/check-in/check-in-form";
import { ToastProvider, useToastViewport } from "@/hooks/use-toast";
import { setAuthTokens } from "@/lib/auth-token";
import { saveLocalGuestCheckIn } from "@/lib/check-in/guest-check-in-persist";
import vi from "@/messages/vi.json";

import { byTestId, click, installMiniDom, settle, type MiniNode } from "./mini-dom";
import { findAll } from "./react-tree";
import { until } from "./routine-harness";

let root: Root | null = null;
let claimStatus = 500;
let pushed: string[] = [];
let toasts: string[] = [];

const router = {
  push: (href: string) => void pushed.push(href),
  replace() {},
  refresh() {},
  back() {},
  forward() {},
  prefetch() {},
};

// Never restored: a late effect must not reach the real API.
globalThis.fetch = (async (input: RequestInfo | URL) => {
  const url = String(input);
  const reply = (status: number, data: unknown) =>
    new Response(JSON.stringify({ success: status < 400, data }), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  if (url.endsWith("/api/v1/auth/login")) {
    return reply(200, {
      tokens: { access_token: "access", refresh_token: "refresh" },
      user: { id: "u1", onboarding_completed: false },
    });
  }
  if (url.endsWith("/api/v1/skin-checks")) return reply(claimStatus, claimStatus < 400 ? { id: "c1" } : null);
  return reply(200, null);
}) as typeof fetch;

function ToastSpy() {
  toasts = useToastViewport().toasts.map((t) => t.title ?? "");
  return null;
}

async function logIn({ skipMode = true, search = "" } = {}): Promise<void> {
  const host: MiniNode = installMiniDom(search);
  Object.assign(globalThis, { dispatchEvent: () => true });
  pushed = [];
  toasts = [];
  // Photo mode with no stored photos is the "photos missing" failure.
  await saveLocalGuestCheckIn({
    payload: {
      skipMode,
      title: "",
      userNote: "da hơi khô",
      environmentNote: "",
      conditions: [],
      symptoms: [],
      skillMode: null,
      locale: "vi",
    },
    files: [],
  });
  root = createRoot(host as unknown as HTMLElement);
  root.render(
    <AppRouterContext.Provider value={router}>
      <SearchParamsContext.Provider value={new URLSearchParams(search)}>
        <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
          <ToastProvider>
            <LoginPage />
            <ToastSpy />
          </ToastProvider>
        </NextIntlClientProvider>
      </SearchParamsContext.Provider>
    </AppRouterContext.Provider>,
  );
  const form = () => findAll(host, ({ node }) => node.nodeName === "FORM")[0];
  await until(() => form() != null, "login form");
  (form()!.props.onSubmit as (e: { preventDefault(): void }) => void)({ preventDefault() {} });
  await until(() => pushed.length > 0, "navigation");
}

describe("login with a guest check-in to claim", { concurrency: false }, () => {
  afterEach(() => {
    root?.unmount();
    root = null;
  });

  it("goes to /check-in when the claim fails, and says where to retry", async () => {
    claimStatus = 500;
    await logIn();
    assert.deepEqual(pushed, ["/check-in"]);
    await until(() => toasts.length > 0, "toast");
    assert.deepEqual(toasts, [vi.auth.claimGuestCheckInFailed]);
    assert.match(toasts[0]!, /trang Ghi nhật ký da/);
    assert.ok(toasts[0]!.includes(vi.checkIn.guestLocal.retryCta));
  });

  it("does the same when ?next= points somewhere else", async () => {
    claimStatus = 500;
    await logIn({ search: "next=/pricing" });
    assert.deepEqual(pushed, ["/check-in"]);
  });

  it("goes to /check-in when the guest photos are gone", async () => {
    await logIn({ skipMode: false });
    assert.deepEqual(pushed, ["/check-in"]);
    await until(() => toasts.length > 0, "toast");
    assert.deepEqual(toasts, [vi.auth.claimGuestCheckInPhotosMissing]);
    assert.ok(toasts[0]!.includes(vi.checkIn.guestLocal.redo));
  });

  it("does not repeat the toast when /check-in retries by itself", async () => {
    claimStatus = 500;
    await logIn();
    root!.unmount();

    const host = installMiniDom();
    Object.assign(globalThis, { dispatchEvent: () => true });
    setAuthTokens("access", "refresh", { emit: false });
    toasts = [];
    await saveLocalGuestCheckIn({
      payload: {
        skipMode: true,
        title: "",
        userNote: "da hơi khô",
        environmentNote: "",
        conditions: [],
        symptoms: [],
        skillMode: null,
        locale: "vi",
      },
      files: [],
    });
    root = createRoot(host as unknown as HTMLElement);
    root.render(
      <AppRouterContext.Provider value={router}>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
            <ToastProvider>
              <CheckInForm />
              <ToastSpy />
            </ToastProvider>
          </NextIntlClientProvider>
        </QueryClientProvider>
      </AppRouterContext.Provider>,
    );
    await until(() => byTestId(host, "guest-checkin-retry-cta")?.disabled === false, "retry card");
    await settle();
    assert.deepEqual(toasts, []);

    click(host, "guest-checkin-retry-cta");
    await until(() => toasts.length > 0, "toast after a manual retry");
    assert.deepEqual(toasts, [vi.auth.claimGuestCheckInFailed]);
  });

  it("keeps the normal destination when the claim succeeds", async () => {
    claimStatus = 200;
    await logIn();
    assert.deepEqual(pushed, ["/onboarding"]);
    assert.deepEqual(toasts, []);
  });
});
