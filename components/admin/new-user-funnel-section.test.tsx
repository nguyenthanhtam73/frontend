import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { createRoot, type Root } from "react-dom/client";

import { NewUserFunnelSection } from "@/components/admin/new-user-funnel-section";
import { setAuthTokens } from "@/lib/auth-token";
import vi from "@/messages/vi.json";
import { byTestId, click, installMiniDom, type MiniNode } from "@/test/mini-dom";
import { until } from "@/test/routine-harness";

const FUNNEL = {
  days: 14,
  timezone: "Asia/Ho_Chi_Minh",
  as_of: "2026-01-01T10:00:00Z",
  cohort: 120,
  excluded: { test: 2, staff: 1 },
  onboarding_skipped: 6,
  matured_for_second: 72,
  steps: [
    { key: "signed_up", label_vi: "Đăng ký", count: 120 },
    { key: "onboarding_complete", label_vi: "Xong phần giới thiệu", count: 84, pct_from_previous: 70 },
    { key: "first_checkin", label_vi: "Check-in lần 1", count: 52, pct_from_previous: 61.9 },
    { key: "second_checkin", label_vi: "Check-in lần 2", count: 28, pct_from_previous: 53.8 },
  ],
  by_source: [
    {
      source: "facebook",
      steps: [
        { key: "signed_up", label_vi: "Đăng ký", count: 40 },
        { key: "onboarding_complete", label_vi: "Xong phần giới thiệu", count: 24, pct_from_previous: 60 },
        { key: "first_checkin", label_vi: "Check-in lần 1", count: 10, pct_from_previous: 41.7 },
        { key: "second_checkin", label_vi: "Check-in lần 2", count: 4, pct_from_previous: 40 },
      ],
    },
  ],
};

const ok = (data: unknown) =>
  new Response(JSON.stringify({ success: true, data }), {
    headers: { "Content-Type": "application/json" },
  });

function textOf(node: MiniNode): string {
  if (node.childNodes.length > 0) return node.childNodes.map(textOf).join("");
  return String(node.nodeValue ?? node.textContent ?? "");
}

let root: Root | null = null;

describe("new-user funnel section on /admin/funnel", { concurrency: false }, () => {
  afterEach(() => {
    root?.unmount();
    root = null;
  });

  function mount(host: MiniNode) {
    setAuthTokens("access", "refresh", { emit: false });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    root = createRoot(host as unknown as HTMLElement);
    root.render(
      <NextIntlClientProvider locale="vi" messages={vi}>
        <QueryClientProvider client={client}>
          <NewUserFunnelSection />
        </QueryClientProvider>
      </NextIntlClientProvider>,
    );
  }

  it("renders steps, highlights the biggest drop, and the by-source table", async () => {
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname === "/api/v1/admin/stats/new-user-funnel") {
        return ok(FUNNEL);
      }
      return ok({});
    }) as typeof fetch;

    const host = installMiniDom();
    mount(host);

    await until(() => Boolean(byTestId(host, "new-user-funnel-report")), "report");
    assert.equal(byTestId(host, "funnel-step-second_checkin")?.["data-biggest-drop"], "true");
    assert.ok(byTestId(host, "funnel-biggest-drop-badge"));
    assert.ok(textOf(host).includes("Bỏ nhiều nhất"));
    assert.ok(textOf(host).includes("Check-in lần 2 chỉ tính"));
    assert.ok(textOf(host).includes("Facebook"));
    assert.ok(textOf(host).includes("tài khoản thử"));
    assert.ok(!textOf(host).includes("61.9%"));
    assert.match(textOf(host), /giữ 61,9% so với bước trước/);
    assert.match(textOf(host), /43,3% trên tổng đăng ký/);
  });

  it("switches to 30 days when the toggle is pressed", async () => {
    const daysSeen: number[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname === "/api/v1/admin/stats/new-user-funnel") {
        daysSeen.push(Number(url.searchParams.get("days")));
        return ok({ ...FUNNEL, days: Number(url.searchParams.get("days")) });
      }
      return ok({});
    }) as typeof fetch;

    const host = installMiniDom();
    mount(host);
    await until(() => daysSeen.includes(14), "initial fetch");
    click(host, "new-user-funnel-days-30");
    await until(() => daysSeen.includes(30), "30d fetch");
    assert.deepEqual(daysSeen, [14, 30]);
  });

  it("shows empty state when cohort is zero", async () => {
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname === "/api/v1/admin/stats/new-user-funnel") {
        return ok({ ...FUNNEL, cohort: 0, steps: FUNNEL.steps.map((s) => ({ ...s, count: 0 })) });
      }
      return ok({});
    }) as typeof fetch;

    const host = installMiniDom();
    mount(host);
    await until(() => Boolean(byTestId(host, "new-user-funnel-empty")), "empty");
    assert.ok(textOf(host).includes("Chưa có đăng ký mới"));
  });
});