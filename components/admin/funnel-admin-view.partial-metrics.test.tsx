import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { NextIntlClientProvider } from "next-intl";
import { createRoot, type Root } from "react-dom/client";

import { FunnelAdminView } from "@/components/admin/funnel-admin-view";
import { setAuthTokens } from "@/lib/auth-token";
import vi from "@/messages/vi.json";
import { installMiniDom, type MiniNode } from "@/test/mini-dom";
import { until } from "@/test/routine-harness";

const router = { push() {}, replace() {}, refresh() {}, back() {}, forward() {}, prefetch() {} };
const ok = (data: unknown) =>
  new Response(JSON.stringify({ success: true, data }), {
    headers: { "Content-Type": "application/json" },
  });

function textOf(node: MiniNode): string {
  if (node.childNodes.length > 0) return node.childNodes.map(textOf).join("");
  return String(node.nodeValue ?? node.textContent ?? "");
}

let root: Root | null = null;

describe("FunnelAdminView partial funnel-stats", { concurrency: false }, () => {
  afterEach(() => {
    root?.unmount();
    root = null;
  });

  it("shows dashes instead of undefined when D1 fields are missing", async () => {
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname === "/api/v1/me") {
        return ok({ id: "a1", is_admin: true });
      }
      if (url.pathname === "/api/v1/admin/funnel-stats") {
        return ok({
          signed_up_1d: 4,
          d1_checkin_users: undefined,
          d1_eligible_users: undefined,
        });
      }
      if (url.pathname === "/api/v1/admin/stats/registrations-by-source") {
        return ok({ days: [] });
      }
      if (url.pathname === "/api/v1/admin/stats/new-user-funnel") {
        return ok({ days: 14, cohort: 0, steps: [], by_source: [], excluded: { test: 0, staff: 0 } });
      }
      if (url.pathname === "/api/v1/admin/traffic-stats") {
        return new Response("not found", { status: 404 });
      }
      if (url.pathname.startsWith("/api/v1/admin/retention")) {
        return new Response("not found", { status: 404 });
      }
      return ok({});
    }) as typeof fetch;

    const host = installMiniDom();
    setAuthTokens("access", "refresh", { emit: false });
    root = createRoot(host as unknown as HTMLElement);
    root.render(
      <AppRouterContext.Provider value={router}>
        <NextIntlClientProvider locale="vi" messages={vi}>
          <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
            <FunnelAdminView />
          </QueryClientProvider>
        </NextIntlClientProvider>
      </AppRouterContext.Provider>,
    );

    await until(() => {
      const text = textOf(host);
      return text.includes("4") && !text.includes("undefined");
    }, "metric tiles without undefined");
  });
});