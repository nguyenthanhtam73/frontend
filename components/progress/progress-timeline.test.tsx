import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { NextIntlClientProvider } from "next-intl";
import { createRoot, type Root } from "react-dom/client";

import { ProgressTimeline } from "@/components/progress/progress-timeline";
import { ToastProvider } from "@/hooks/use-toast";
import { setAuthTokens } from "@/lib/auth-token";
import { PlanTierProvider } from "@/lib/premium/plan-tier-context";
import { useAuthStore, type AuthUser } from "@/lib/stores/auth-store";
import vi from "@/messages/vi.json";
import { byTestId, click, installMiniDom, settle, type MiniNode } from "@/test/mini-dom";
import { findAll } from "@/test/react-tree";
import { textOf, until } from "@/test/routine-harness";

const router = { push() {}, replace() {}, refresh() {}, back() {}, forward() {}, prefetch() {} };
let root: Root | null = null;
let premium = false;
let ranges: string[] = [];

// Never restored: a late effect must not reach the real API.
globalThis.fetch = (async (input: RequestInfo | URL) => {
  const url = new URL(String(input));
  let data: unknown = null;
  if (url.pathname === "/api/v1/me/usage") {
    data = {
      plan_tier: premium ? "premium" : "free",
      is_premium: premium,
      is_premium_plus: false,
      progress_history_months: premium ? 12 : 3,
    };
  } else if (url.pathname === "/api/v1/progress/summary") {
    data = { summary: { total_checks: 4 } };
  } else if (url.pathname === "/api/v1/progress") {
    ranges.push(url.searchParams.get("range")!);
    data = { range_days: 0, to: "2026-12-26", total: 0, entries: [], summary: { total_checks: 0, streak_days: 0 } };
  }
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}) as typeof fetch;

async function mount(plan: "free" | "premium"): Promise<MiniNode> {
  const host = installMiniDom();
  premium = plan === "premium";
  ranges = [];
  setAuthTokens("access", "refresh", { emit: false });
  useAuthStore.setState({ user: { id: "u1", plan_tier: plan } as AuthUser, loading: false });
  root = createRoot(host as unknown as HTMLElement);
  root.render(
    <AppRouterContext.Provider value={router}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
          <ToastProvider>
            <PlanTierProvider>
              <ProgressTimeline />
            </PlanTierProvider>
          </ToastProvider>
        </NextIntlClientProvider>
      </QueryClientProvider>
    </AppRouterContext.Provider>,
  );
  return host;
}

const expandButton = (host: MiniNode) => findAll(host, ({ props }) => props["data-testid"] === "progress-empty-expand-range")[0];
const upsell = (host: MiniNode) => findAll(host, ({ props }) => props.id === "upsell-progress-history");

describe("/progress empty-range expand button", { concurrency: false }, () => {
  afterEach(() => {
    root?.unmount();
    root = null;
  });

  it("moves a free user to 90 days instead of showing the upsell", async () => {
    const host = await mount("free");
    await until(() => expandButton(host) != null, "expand button");
    assert.equal(textOf(expandButton(host)!.node), "Xem 90 ngày");

    click(host, "progress-empty-expand-range");
    await until(() => ranges.includes("90"), "90-day fetch");
    await until(() => byTestId(host, "progress-empty-check-in") != null, "90-day empty state");

    assert.deepEqual(ranges, ["30", "90"]);
    assert.equal(upsell(host).length, 0);
    // 90 days is the widest Free range, so there is nothing left to offer.
    assert.equal(expandButton(host), undefined);
  });

  it("still opens all time for a Premium user", async () => {
    const host = await mount("premium");
    await until(() => (expandButton(host) ? textOf(expandButton(host)!.node) === "Xem toàn bộ thời gian" : false), "button");
    await settle();

    click(host, "progress-empty-expand-range");
    await until(() => ranges.includes("all"), "all-time fetch");
    assert.equal(upsell(host).length, 0);
  });
});
