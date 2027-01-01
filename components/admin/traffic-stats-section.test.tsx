import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { NextIntlClientProvider } from "next-intl";
import { createRoot, type Root } from "react-dom/client";

import { FunnelAdminView } from "@/components/admin/funnel-admin-view";
import { setAuthTokens } from "@/lib/auth-token";
import vi from "@/messages/vi.json";
import { byTestId, click, installMiniDom, type MiniNode } from "@/test/mini-dom";
import { until } from "@/test/routine-harness";

const router = { push() {}, replace() {}, refresh() {}, back() {}, forward() {}, prefetch() {} };
const copy = vi.adminFunnel.traffic;

function report(days: number) {
  return {
    days,
    from: days === 7 ? "2026-12-23" : "2026-11-30",
    to: "2026-12-29",
    timezone: "Asia/Ho_Chi_Minh",
    totals: {
      visits: days === 7 ? 40 : 900,
      signups: 5,
      guide_views: 31,
      tool_uses_free: 12,
      tool_uses_ai: 3,
      signup_cta_clicks: 9,
    },
    by_source: [
      { source_group: "google", visits: 32, signups: 2 },
      { source_group: "other_search", visits: 0, signups: 1 },
      { source_group: "social", visits: 3, signups: 0 },
      { source_group: "direct", visits: 5, signups: 0 },
      { source_group: "other", visits: 0, signups: 0 },
      { source_group: "unknown", visits: 4, signups: 2 },
      { source_group: "android", visits: 0, signups: 3 },
    ],
    top_landing_pages: [{ landing_path: "/guides/da-nong-am", visits: 21, signups: 2 }],
    top_ingredient_pairs: [
      { ingredient_a: "retinol", ingredient_b: "spf", free: 7, ai: 1, total: 8 },
    ],
    as_of: "2026-12-29T15:51:08Z",
  };
}

const EMPTY = {
  ...report(7),
  totals: {
    visits: 0,
    signups: 0,
    guide_views: 0,
    tool_uses_free: 0,
    tool_uses_ai: 0,
    signup_cta_clicks: 0,
  },
  top_landing_pages: [],
  top_ingredient_pairs: [],
};

type Traffic = (days: number) => Response | Promise<Response>;

const ok = (data: unknown) => new Response(JSON.stringify({ success: true, data }));
/** What a backend without the route answers. */
const notDeployed = () =>
  new Response("Cannot GET /api/v1/admin/traffic-stats", { status: 404 });

/** Replaces `fetch` for the rest of the test process; see `test/routine-harness`. */
const REGISTRATIONS_FIXTURE = {
  timezone: "Asia/Ho_Chi_Minh",
  since: "2026-12-23",
  days: [
    {
      date: "2026-12-29",
      tiktok: 5,
      tiktok_organic: 2,
      facebook: 4,
      facebook_organic: 1,
      threads: 3,
      other: 1,
      none: 0,
    },
    {
      date: "2026-12-28",
      tiktok: 1,
      facebook: 0,
      other: 0,
      none: 0,
    },
  ],
};

function fakeAdminApi(traffic: Traffic, registrations: unknown = { days: [] }) {
  const api = { traffic, requested: [] as string[] };
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    if (url.pathname === "/api/v1/me") return ok({ id: "a1", is_admin: true });
    if (url.pathname === "/api/v1/admin/funnel-stats") return ok({ signed_up_1d: 4711 });
    if (url.pathname === "/api/v1/admin/stats/registrations-by-source") return ok(registrations);
    if (url.pathname === "/api/v1/admin/traffic-stats") {
      api.requested.push(url.search);
      return api.traffic(Number(url.searchParams.get("days")));
    }
    return ok({});
  }) as typeof fetch;
  return api;
}

let root: Root | null = null;

/** React updates an existing text node through `nodeValue`, not `textContent`. */
function textOf(node: MiniNode): string {
  if (node.childNodes.length > 0) return node.childNodes.map(textOf).join("");
  return String(node.nodeValue ?? node.textContent ?? "");
}

function mount(): MiniNode {
  const host = installMiniDom();
  setAuthTokens("access", "refresh", { emit: false });
  root = createRoot(host as unknown as HTMLElement);
  root.render(
    <AppRouterContext.Provider value={router}>
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        <QueryClientProvider client={new QueryClient()}>
          <FunnelAdminView />
        </QueryClientProvider>
      </NextIntlClientProvider>
    </AppRouterContext.Provider>,
  );
  return host;
}

const shown = (host: MiniNode, testId: string) =>
  until(() => byTestId(host, testId) != null, testId);

function tableRows(node: MiniNode): string[][] {
  if (node.nodeName === "TR") return [node.childNodes.map(textOf)];
  return node.childNodes.flatMap(tableRows);
}

describe("traffic section on /admin/funnel", { concurrency: false }, () => {
  afterEach(() => {
    root?.unmount();
    root = null;
  });

  it("shows loading, then the last 7 days, then 30 days on request", async () => {
    let release: (response: Response) => void = () => {};
    const api = fakeAdminApi(() => new Promise<Response>((resolve) => (release = resolve)));
    const host = mount();
    await shown(host, "traffic-loading");

    await until(() => api.requested.length === 1, "request");
    release(ok(report(7)));
    await shown(host, "traffic-report");
    assert.deepEqual(api.requested, ["?days=7"]);

    const rows = tableRows(host);
    const row = (label: string) => rows.find((cells) => cells[0] === label)?.slice(1);
    assert.deepEqual(row("Google"), ["32", "2", "6,3%"]);
    assert.deepEqual(row(copy.sources.other_search), ["0", "1", "—"]);
    assert.deepEqual(row(copy.sources.social), ["3", "0", "0%"]);
    assert.deepEqual(row(copy.sources.unknown), ["4", "2", "—"]);
    assert.deepEqual(row(copy.sources.android), ["0", "3", "—"]);
    assert.deepEqual(row("/guides/da-nong-am"), ["21", "2"]);
    assert.deepEqual(row("Retinol + Chống nắng"), ["7", "1", "8"]);
    assert.ok(textOf(host).includes("23/12/2026 – 29/12/2026"));

    const busy = () => (byTestId(host, "traffic-body") as Record<string, unknown>)["aria-busy"];
    click(host, "traffic-days-30");
    await until(() => api.requested.length === 2, "30-day request");
    assert.equal(busy(), true);
    assert.ok(byTestId(host, "traffic-report"), "keeps the report while the next range loads");

    release(ok(report(30)));
    await until(() => textOf(host).includes("30/11/2026 – 29/12/2026"), "30 days");
    assert.equal(busy(), false);
    assert.deepEqual(api.requested, ["?days=7", "?days=30"]);
    assert.equal((byTestId(host, "traffic-days-30") as Record<string, unknown>)["aria-pressed"], true);
    assert.ok(textOf(host).includes("900"));

    api.traffic = (days) => ok(report(days));
    click(host, "traffic-days-7");
    await until(() => textOf(host).includes("23/12/2026 – 29/12/2026"), "back to 7 days");
    assert.equal(textOf(host).includes("900"), false);
  });

  it("says when there is nothing to show", async () => {
    fakeAdminApi(() => ok(EMPTY));
    const host = mount();
    await shown(host, "traffic-empty");
    assert.ok(textOf(host).includes(copy.empty));
  });

  it("keeps the rest of the page when the backend has no report yet", async () => {
    fakeAdminApi(notDeployed);
    const host = mount();
    await shown(host, "traffic-error");
    await until(() => textOf(host).includes("4711"), "funnel cards");

    assert.ok(textOf(host).includes(copy.notAvailable));
    assert.ok(textOf(host).includes(vi.adminFunnel.sources.title));
    assert.ok(textOf(host).includes(vi.adminFunnel.sources.empty));
    assert.equal(textOf(host).includes(vi.adminFunnel.loadError), false);
  });

  it("shows an error for an unreadable response and loads on retry", async () => {
    const api = fakeAdminApi(() => ok({ totals: null }));
    const host = mount();
    await shown(host, "traffic-error");
    await until(() => textOf(host).includes("4711"), "funnel cards");
    assert.ok(textOf(host).includes(copy.loadError));

    api.traffic = (days) => ok(report(days));
    click(host, "traffic-retry");
    await shown(host, "traffic-report");
    assert.equal(byTestId(host, "traffic-error"), null);
  });

  it("shows Threads and organic splits in the sign-ups-by-source table", async () => {
    fakeAdminApi(() => ok(EMPTY), REGISTRATIONS_FIXTURE);
    const host = mount();
    await until(
      () => textOf(host).includes(vi.adminFunnel.sources.colThreads),
      "registrations table",
    );
    const text = textOf(host);
    assert.ok(text.includes("Threads"));
    assert.ok(text.includes("Quảng cáo 3"));
    assert.ok(text.includes("Tự nhiên 2"));
    assert.ok(text.includes("Quảng cáo 3 · Tự nhiên 1"));
    assert.equal(text.includes("13"), true);
  });
});
