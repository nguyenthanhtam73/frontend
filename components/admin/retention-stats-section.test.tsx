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
const copy = vi.adminFunnel.retention;

function window(day: number, eligible: number, returned: number, within: number, size = eligible) {
  const rate = (part: number) => (eligible === 0 ? null : Math.round((part * 1000) / eligible) / 10);
  return {
    day,
    eligible,
    returned,
    rate_pct: rate(returned),
    returned_within: within,
    within_rate_pct: rate(within),
    complete: size > 0 && eligible === size,
  };
}

const REPORT = {
  timezone: "Asia/Ho_Chi_Minh",
  as_of: "2026-12-29T15:51:08Z",
  today: "2026-12-29",
  days: [1, 7, 14, 30],
  accounts: { included: 9, excluded_test: 1, excluded_staff: 1 },
  overall: [
    window(1, 8, 2, 2, 9),
    window(7, 6, 1, 4, 9),
    window(14, 4, 0, 3, 9),
    window(30, 0, 0, 0, 9),
  ],
  by_source: [
    {
      source_group: "google",
      accounts: 6,
      windows: [window(1, 6, 2, 2), window(7, 5, 1, 3, 6), window(14, 3, 0, 2, 6), window(30, 0, 0, 0, 6)],
    },
    {
      source_group: "social",
      accounts: 0,
      windows: [window(1, 0, 0, 0), window(7, 0, 0, 0), window(14, 0, 0, 0), window(30, 0, 0, 0)],
    },
    {
      source_group: "android",
      accounts: 3,
      windows: [window(1, 2, 0, 0, 3), window(7, 1, 0, 1, 3), window(14, 1, 0, 1, 3), window(30, 0, 0, 0, 3)],
    },
  ],
  weekly_cohorts: [
    {
      week_start: "2026-12-21",
      week_end: "2026-12-27",
      accounts: 4,
      windows: [window(1, 4, 0, 0), window(7, 1, 0, 1, 4), window(14, 0, 0, 0, 4), window(30, 0, 0, 0, 4)],
    },
  ],
};

const ok = (data: unknown) => new Response(JSON.stringify({ success: true, data }));

/** Replaces `fetch` for the rest of the test process; see `test/routine-harness`. */
function fakeAdminApi(retention: () => Response | Promise<Response>) {
  const api = { retention, requested: [] as string[] };
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    if (url.pathname === "/api/v1/me") return ok({ id: "a1", is_admin: true });
    if (url.pathname === "/api/v1/admin/funnel-stats") return ok({ signed_up_1d: 4711 });
    if (url.pathname === "/api/v1/admin/stats/registrations-by-source") return ok({ days: [] });
    if (url.pathname === "/api/v1/admin/retention-stats") {
      api.requested.push(url.search);
      return api.retention();
    }
    return ok({});
  }) as typeof fetch;
  return api;
}

let root: Root | null = null;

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

function propsOf(node: MiniNode): Record<string, unknown> {
  const entry = Object.entries(node).find(([key]) => key.startsWith("__reactProps$"));
  return (entry?.[1] ?? {}) as Record<string, unknown>;
}

/** `byTestId` returns props; reading text needs the node. */
function nodeByTestId(node: MiniNode, testId: string): MiniNode | null {
  if (propsOf(node)["data-testid"] === testId) return node;
  for (const child of node.childNodes) {
    const found = nodeByTestId(child, testId);
    if (found) return found;
  }
  return null;
}

const textIn = (host: MiniNode, testId: string) => {
  const node = nodeByTestId(host, testId);
  assert.ok(node, testId);
  return textOf(node);
};

function rows(node: MiniNode): MiniNode[] {
  if (node.nodeName === "TR") return [node];
  return node.childNodes.flatMap(rows);
}

/** The body row of a heat table whose label starts with `label`. */
function row(host: MiniNode, table: string, label: string) {
  const found = rows(nodeByTestId(host, table) as MiniNode).find((tr) =>
    textOf(tr).startsWith(label),
  );
  assert.ok(found, `row ${label}`);
  const cells = found.childNodes.slice(1);
  return {
    text: cells.map(textOf),
    state: cells.map((td) => propsOf(td)["data-state"]),
  };
}

describe("retention section on /admin/funnel", { concurrency: false }, () => {
  afterEach(() => {
    root?.unmount();
    root = null;
  });

  it("shows loading, then headline cards, cohorts and sources, and switches mode", async () => {
    let release: (response: Response) => void = () => {};
    const api = fakeAdminApi(() => new Promise<Response>((resolve) => (release = resolve)));
    const host = mount();
    await shown(host, "retention-loading");
    await until(() => api.requested.length === 1, "request");
    release(ok(REPORT));
    await shown(host, "retention-report");
    assert.deepEqual(api.requested, ["?weeks=12"]);

    assert.equal(textIn(host, "retention-card-1"), "Ngày 125%2/8 người1 chưa đến ngày");
    assert.equal(textIn(host, "retention-card-7"), "Ngày 716,7%1/6 người3 chưa đến ngày");
    assert.equal(textIn(host, "retention-card-14"), "Ngày 140%0/4 người5 chưa đến ngày");
    assert.equal(textIn(host, "retention-card-30"), "Ngày 30—Chưa đến ngày");

    const cohort = row(host, "retention-cohorts", "21/12");
    assert.deepEqual(cohort.state, ["complete", "partial", "not-reached", "not-reached"]);
    assert.ok(cohort.text[0].startsWith("0%0/4"));
    assert.ok(cohort.text[2].includes(copy.notReached));

    assert.deepEqual(row(host, "retention-sources", "App Android").state, [
      "partial",
      "partial",
      "partial",
      "not-reached",
    ]);
    assert.equal(textIn(host, "retention-sources").includes(vi.adminFunnel.traffic.sources.social), false);
    assert.ok(textIn(host, "retention-note").includes(copy.noteTitle));

    click(host, "retention-mode-within");
    await until(() => textIn(host, "retention-card-7").startsWith("Trong 7 ngày"), "within");
    assert.equal(textIn(host, "retention-card-7"), "Trong 7 ngày66,7%4/6 người3 chưa đến ngày");
    assert.ok(row(host, "retention-cohorts", "21/12").text[1].startsWith("100%1/1"));
    assert.equal(api.requested.length, 1);
  });

  it("says when there are no accounts, and when no week has sign-ups", async () => {
    fakeAdminApi(() => ok({ ...REPORT, accounts: { included: 0 }, weekly_cohorts: [] }));
    let host = mount();
    await shown(host, "retention-empty");
    assert.ok(textOf(host).includes(copy.empty));
    assert.equal(byTestId(host, "retention-report"), null);
    root?.unmount();

    fakeAdminApi(() => ok({ ...REPORT, weekly_cohorts: [] }));
    host = mount();
    await shown(host, "retention-report");
    assert.ok(textIn(host, "retention-cohorts").includes("12 tuần"));
  });

  it("hides itself, and only itself, when the backend has no report yet", async () => {
    let release: (response: Response) => void = () => {};
    const api = fakeAdminApi(() => new Promise<Response>((resolve) => (release = resolve)));
    const host = mount();
    await shown(host, "retention-loading");
    await until(() => api.requested.length === 1, "request");
    release(new Response("Cannot GET /api/v1/admin/retention-stats", { status: 404 }));
    await until(() => !textOf(host).includes(copy.title), "section removed");

    await until(() => textOf(host).includes("4711"), "funnel cards");
    assert.equal(byTestId(host, "retention-error"), null);
    assert.equal(byTestId(host, "retention-mode-exact"), null);
    assert.ok(textOf(host).includes(vi.adminFunnel.traffic.title));
  });

  it("shows an error for a failed or unreadable response and loads on retry", async () => {
    const failures = [
      () => new Response("boom", { status: 500 }),
      () => ok({ overall: null }),
    ];
    for (const failure of failures) {
      const api = fakeAdminApi(failure);
      const host = mount();
      await shown(host, "retention-error");
      assert.ok(textOf(host).includes(copy.loadError));

      api.retention = () => ok(REPORT);
      click(host, "retention-retry");
      await shown(host, "retention-report");
      assert.equal(byTestId(host, "retention-error"), null);
      root?.unmount();
      root = null;
    }
  });
});
