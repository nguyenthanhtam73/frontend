import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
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
  const { BeDaHomeSlot, BeDaRoutineSlot } = await import("@/components/mascot/be-da-slots");
  const { BeDaIntroNudge } = await import("@/components/mascot/intro/be-da-intro-nudge");
  return {
    "/check-in": (
      <>
        <BeDaIntroNudge />
        <BeDaHomeSlot />
      </>
    ),
    "/progress": <BeDaHomeSlot />,
    "/routine": <BeDaRoutineSlot />,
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

  for (const path of ["/check-in", "/progress", "/routine"] as const) {
    it(`${path} hides her while introSeen is false`, async () => {
      const { host, client } = signedIn(false);
      const root = mount(host, client, (await pages())[path]);
      await settle(() => chip(host));
      assert.equal(chip(host), false);
      assert.equal(invite(host), path === "/check-in");
      root.unmount();
    });

    it(`${path} shows her once introSeen is true`, async () => {
      const { host, client } = signedIn(true);
      const root = mount(host, client, (await pages())[path]);
      await settle(() => chip(host));
      assert.equal(chip(host), true);
      assert.equal(invite(host), false);
      root.unmount();
    });
  }

  it("follows introSeen while the page stays open", async () => {
    const { host, client, server } = signedIn(false);
    const root = mount(host, client, (await pages())["/check-in"]);
    await settle(() => invite(host));
    assert.equal(chip(host), false);

    const set = (introSeen: boolean) => {
      server.introSeen = introSeen;
      client.setQueryData<MascotSnapshot>(mascotQueryKey, (current) => ({ ...current!, introSeen }));
    };
    set(true);
    await settle(() => chip(host) && !invite(host));
    assert.equal(chip(host), true);
    assert.equal(invite(host), false);

    set(false);
    await settle(() => !chip(host) && invite(host));
    assert.equal(chip(host), false);
    assert.equal(invite(host), true);
    root.unmount();
  });

  it("keeps her on an older API with no introSeen field", async () => {
    const { host, client } = signedIn(null);
    const root = mount(host, client, (await pages())["/check-in"]);
    await settle(() => chip(host));
    assert.equal(chip(host), true);
    assert.equal(invite(host), false);
    root.unmount();
  });

  it("renders nothing for her on the server, so hydration has nothing to disagree with", async () => {
    const { client } = signedIn(true);
    const html = renderToStaticMarkup(app(client, (await pages())["/check-in"]));
    assert.doesNotMatch(html, /be-da-diary-chip|beda-intro-invite/);
  });
});
