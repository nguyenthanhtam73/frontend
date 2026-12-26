import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { NextIntlClientProvider } from "next-intl";
import { createRoot, type Root } from "react-dom/client";

import { RoutineEditor } from "@/components/routine/routine-editor";
import { setAuthTokens } from "@/lib/auth-token";
import { PlanTierProvider } from "@/lib/premium/plan-tier-context";
import vi from "@/messages/vi.json";
import { byTestId, click, installMiniDom, type MiniNode } from "@/test/mini-dom";
import { fakeRoutineApi, savedRoutine, textOf, until } from "@/test/routine-harness";

const router = { push() {}, replace() {}, refresh() {}, back() {}, forward() {}, prefetch() {} };
let root: Root | null = null;

async function mount(): Promise<MiniNode> {
  const host = installMiniDom();
  Object.assign(globalThis, {
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    getComputedStyle: () => ({ lineHeight: "20px", getPropertyValue: () => "" }),
    requestAnimationFrame: () => 0,
  });
  setAuthTokens("access", "refresh", { emit: false });
  root = createRoot(host as unknown as HTMLElement);
  root.render(
    <AppRouterContext.Provider value={router}>
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <PlanTierProvider>
            <RoutineEditor />
          </PlanTierProvider>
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

  it("names the streak unit once above the editor", async () => {
    const api = fakeRoutineApi();
    api.history.streak_days = 3;
    const host = await mount();
    await until(() => textOf(host).includes("Chuỗi 3 ngày"), "streak heading");
    assert.equal(/ngày\s*ngày/.test(textOf(host)), false);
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

describe("RoutineEditor desktop sticky save bar", { concurrency: false }, () => {
  afterEach(() => {
    root?.unmount();
    root = null;
  });

  const bar = (host: MiniNode) => byTestId(host, "routine-save-bar");
  const classes = (host: MiniNode) => String(bar(host)?.className).split(" ");

  function editFirstStep(host: MiniNode) {
    const title = byTestId(host, "routine-step-title-morning-0");
    (title?.onChange as (e: unknown) => void)({ target: { value: "Gel rửa mặt" } });
  }

  async function mountEditor(api = fakeRoutineApi(), editAllowed = true) {
    api.usage = { plan_tier: "free", features: { edit_routine: { allowed: editAllowed } } };
    const host = await mount();
    await until(() => byTestId(host, "routine-step-title-morning-0") != null, "editor");
    return { api, host };
  }

  it("has no bar while clean, then sticks to the viewport bottom after an edit", async () => {
    const { host } = await mountEditor();
    assert.equal(bar(host), null);

    editFirstStep(host);
    await until(() => bar(host) != null, "save bar");
    assert.equal(bar(host)?.["data-save-stuck"], "true");
    assert.ok(classes(host).includes("lg:sticky"));
    assert.ok(classes(host).includes("lg:bottom-4"));
    assert.ok(!classes(host).includes("lg:static"));
    assert.ok(classes(host).includes("max-lg:fixed"), "mobile bar is unchanged");
    assert.equal(byTestId(host, "routine-save")?.disabled, false);
  });

  it("stays put and locked while saving, then lets go once saved", async () => {
    const { api, host } = await mountEditor();
    api.hold = true;
    editFirstStep(host);
    await until(() => bar(host) != null, "save bar");

    click(host, "routine-save");
    await until(() => byTestId(host, "routine-save")?.disabled === true, "save lock");
    assert.equal(bar(host)?.["data-save-stuck"], "true");

    await until(() => api.posts.length === 1, "POST");
    api.release();
    await until(() => bar(host) == null, "bar gone", 5000);
  });

  it("stays in the page when manual edits are locked", async () => {
    const api = fakeRoutineApi(savedRoutine({ saved: false }));
    const { host } = await mountEditor(api, false);
    await until(() => bar(host) != null && byTestId(host, "routine-save")?.disabled === true, "locked bar");

    assert.equal(bar(host)?.["data-save-stuck"], undefined);
    assert.ok(classes(host).includes("lg:static"));
    assert.ok(!classes(host).includes("lg:sticky"));
  });

  it("shows premium_required in Vietnamese with a Vietnamese close label", async () => {
    const api = fakeRoutineApi();
    api.postError = { status: 403, code: "premium_required", message: "upgrade your plan" };
    const { host } = await mountEditor(api);
    editFirstStep(host);
    await until(() => bar(host) != null, "save bar");

    click(host, "routine-save");
    await until(() => textOf(host).includes(vi.netError.premiumRequired), "banner");
    assert.ok(!textOf(host).includes("premium_required"));
    assert.ok(findByAriaLabel(host, vi.routine.dismiss), "close button");
    assert.equal(findByAriaLabel(host, "Close"), false);
    assert.equal(bar(host)?.["data-save-stuck"], "true", "edits are still unsaved");
  });

  it("translates premium_required on a failed tick too", async () => {
    mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-26T08:00:00+07:00") });
    const api = fakeRoutineApi();
    api.postError = { status: 403, code: "premium_required", message: "upgrade your plan" };
    const { host } = await mountEditor(api);

    click(host, "routine-step-tick-morning-0");
    await until(() => byTestId(host, "routine-tick-error-morning") != null, "error");
    assert.equal(byTestId(host, "routine-tick-error-morning")?.children, vi.netError.premiumRequired);
    mock.timers.reset();
  });
});

function findByAriaLabel(node: MiniNode, label: string): boolean {
  const key = Object.keys(node).find((name) => name.startsWith("__reactProps$"));
  const props = key ? (node[key] as Record<string, unknown>) : {};
  return props["aria-label"] === label || node.childNodes.some((child) => findByAriaLabel(child, label));
}
