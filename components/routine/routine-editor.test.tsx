import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { NextIntlClientProvider } from "next-intl";
import { createRoot, type Root } from "react-dom/client";

import { RoutineEditor } from "@/components/routine/routine-editor";
import { setAuthTokens } from "@/lib/auth-token";
import vi from "@/messages/vi.json";
import { byTestId, click, installMiniDom, type MiniNode } from "@/test/mini-dom";
import { fakeRoutineApi, textOf, until } from "@/test/routine-harness";

const originalFetch = globalThis.fetch;
const router = { push() {}, replace() {}, refresh() {}, back() {}, forward() {}, prefetch() {} };
let root: Root | null = null;

async function mount(): Promise<MiniNode> {
  const host = installMiniDom();
  Object.assign(globalThis, {
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    getComputedStyle: () => ({ lineHeight: "20px", getPropertyValue: () => "" }),
  });
  setAuthTokens("access", "refresh", { emit: false });
  root = createRoot(host as unknown as HTMLElement);
  root.render(
    <AppRouterContext.Provider value={router}>
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <RoutineEditor />
        </QueryClientProvider>
      </NextIntlClientProvider>
    </AppRouterContext.Provider>,
  );
  return host;
}

describe("RoutineEditor saving safety", { concurrency: false }, () => {
  afterEach(() => {
    root?.unmount();
    root = null;
    mock.timers.reset();
    globalThis.fetch = originalFetch;
  });

  it("shows «Thử lại» with no Save when the load fails, then loads on retry", async () => {
    const api = fakeRoutineApi();
    api.failGet = true;
    const host = await mount();
    await until(() => byTestId(host, "routine-load-error") != null, "load error");

    assert.ok(textOf(host).includes(vi.routine.loadError));
    assert.equal(byTestId(host, "routine-load-retry")?.children, "Thử lại");
    assert.equal(byTestId(host, "routine-save"), null);
    assert.equal(byTestId(host, "routine-section-morning"), null);

    api.failGet = false;
    click(host, "routine-load-retry");
    await until(() => byTestId(host, "routine-section-morning") != null, "editor");
    assert.equal(byTestId(host, "routine-load-error"), null);
    assert.ok(byTestId(host, "routine-step-morning-0"));
    assert.equal(api.posts.length, 0);
  });

  it("puts a failed tick back and shows the error on that session", async () => {
    mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-26T08:00:00+07:00") });
    const api = fakeRoutineApi();
    api.failPost = true;
    const host = await mount();
    const tick = () => byTestId(host, "routine-step-tick-morning-0");
    await until(() => tick() != null, "editor");

    click(host, "routine-step-tick-morning-0");
    await until(() => tick()?.["aria-pressed"] === true, "optimistic tick");
    await until(() => byTestId(host, "routine-tick-error-morning") != null, "error");
    assert.equal(tick()?.["aria-pressed"], false);
    assert.equal(byTestId(host, "routine-tick-error-morning")?.children, vi.routine.tickSaveError);
    assert.equal(byTestId(host, "routine-tick-error-evening"), null);
  });
});
