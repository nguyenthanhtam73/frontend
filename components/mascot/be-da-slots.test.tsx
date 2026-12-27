import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";

import { streakQueryKey } from "@/lib/api/streak";
import { defaultSnapshot, type MascotSnapshot } from "@/lib/mascot/model";
import { mascotQueryKey } from "@/lib/mascot/query-key";
import { useAuthStore, type AuthUser } from "@/lib/stores/auth-store";
import { byTestId, installMiniDom, settle, type MiniNode } from "@/test/mini-dom";
import messages from "../../messages/vi.json";

const router = {
  push: () => {},
  replace: () => {},
  refresh: () => {},
  back: () => {},
  forward: () => {},
  prefetch: () => {},
};

function app(client: QueryClient, children: ReactNode) {
  return (
    <AppRouterContext.Provider value={router}>
      <NextIntlClientProvider
        locale="vi"
        messages={messages}
        timeZone="Asia/Ho_Chi_Minh"
      >
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </NextIntlClientProvider>
    </AppRouterContext.Provider>
  );
}

/** A signed-in Bé Da account whose server answers with `server.introSeen`. */
function signedIn(introSeen: boolean | null) {
  const host = installMiniDom();
  Object.assign(document, { querySelector: () => null });
  Object.assign(globalThis, {
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    MutationObserver: class {
      observe() {}
      disconnect() {}
    },
  });

  const server = { introSeen };
  // Never restored: a late request from a finished test must not reach the real API.
  globalThis.fetch = (async () => {
    const data = server.introSeen === null ? {} : { intro_seen: server.introSeen };
    return new Response(JSON.stringify({ success: true, data }), {
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  useAuthStore.setState({
    user: { id: "u1", onboarding_completed: true, features: { mascot: true } } as AuthUser,
    loading: false,
  });

  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  client.setQueryData(mascotQueryKey, { ...defaultSnapshot(), introSeen });
  client.setQueryData(streakQueryKey, { current_streak: 1, longest_streak: 1 });
  return { host, client, server };
}

// Imported after installMiniDom: next/dynamic picks its server stub when `window` is missing at load.
async function pages() {
  const { BeDaFloatingSlot } = await import("@/components/mascot/be-da-slots");
  const { BeDaIntroNudge } = await import("@/components/mascot/intro/be-da-intro-nudge");
  return function page(pathname: string) {
    return (
      <PathnameContext.Provider value={pathname}>
        {pathname === "/check-in" ? <BeDaIntroNudge /> : null}
        <BeDaFloatingSlot />
      </PathnameContext.Provider>
    );
  };
}

function mount(host: MiniNode, client: QueryClient, page: ReactNode) {
  const root = createRoot(host as unknown as HTMLElement);
  root.render(app(client, page));
  return root;
}

const chip = (host: MiniNode) => byTestId(host, "be-da-diary-chip") != null;
const invite = (host: MiniNode) => byTestId(host, "beda-intro-invite") != null;

describe("floating Bé Da and the intro", { concurrency: false }, () => {
  afterEach(() => {
    useAuthStore.setState({ user: null, loading: false });
  });

  for (const path of ["/routine", "/progress", "/cabinet", "/wardrobe", "/settings", "/me/memory"]) {
    it(`${path} hides her while introSeen is false`, async () => {
      const { host, client } = signedIn(false);
      const root = mount(host, client, (await pages())(path));
      await settle(() => chip(host));
      assert.equal(chip(host), false);
      root.unmount();
    });

    it(`${path} shows her once introSeen is true`, async () => {
      const { host, client } = signedIn(true);
      const root = mount(host, client, (await pages())(path));
      await settle(() => chip(host));
      assert.equal(chip(host), true);
      root.unmount();
    });
  }

  for (const path of ["/be-da", "/be-da/phong/DA7K2M", "/check-in", "/onboarding", "/goc-binh-yen/game"]) {
    it(`${path} never shows her`, async () => {
      const { host, client } = signedIn(true);
      const root = mount(host, client, (await pages())(path));
      await settle(() => chip(host));
      assert.equal(chip(host), false);
      root.unmount();
    });
  }

  it("waits for the first skin check-in", async () => {
    const { host, client } = signedIn(true);
    client.setQueryData(streakQueryKey, { current_streak: 0, longest_streak: 0 });
    const root = mount(host, client, (await pages())("/routine"));
    await settle(() => chip(host));
    assert.equal(chip(host), false);

    client.setQueryData(streakQueryKey, { current_streak: 0, longest_streak: 0, last_check_in_date: "2026-12-01" });
    await settle(() => chip(host));
    assert.equal(chip(host), true);
    root.unmount();
  });

  for (const [who, user] of [
    ["a signed-out visitor", null],
    ["an account without the mascot feature", { id: "u1", onboarding_completed: true } as AuthUser],
  ] as const) {
    it(`renders nothing for ${who}`, async () => {
      const { host, client } = signedIn(true);
      useAuthStore.setState({ user, loading: false });
      const root = mount(host, client, (await pages())("/routine"));
      await settle(() => chip(host));
      assert.equal(chip(host), false);
      root.unmount();
    });
  }

  it("follows introSeen while the check-in page stays open", async () => {
    const { host, client, server } = signedIn(false);
    const root = mount(host, client, (await pages())("/check-in"));
    await settle(() => invite(host));
    assert.equal(invite(host), true);

    server.introSeen = true;
    client.setQueryData<MascotSnapshot>(mascotQueryKey, (current) => ({ ...current!, introSeen: true }));
    await settle(() => !invite(host));
    assert.equal(invite(host), false);
    assert.equal(chip(host), false);
    root.unmount();
  });

  it("keeps her on an older API with no introSeen field", async () => {
    const { host, client } = signedIn(null);
    const root = mount(host, client, (await pages())("/routine"));
    await settle(() => chip(host));
    assert.equal(chip(host), true);
    root.unmount();
  });

  it("renders nothing for her on the server, so hydration has nothing to disagree with", async () => {
    const { client } = signedIn(true);
    const html = renderToStaticMarkup(app(client, (await pages())("/routine")));
    assert.doesNotMatch(html, /be-da-diary-chip|beda-intro-invite/);
  });
});
