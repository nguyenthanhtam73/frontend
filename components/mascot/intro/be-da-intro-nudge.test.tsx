import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { NextIntlClientProvider } from "next-intl";
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";

import { BeDaIntroInvite } from "@/components/mascot/intro/be-da-intro-invite";
import { BeDaIntroRoute } from "@/components/mascot/intro/be-da-intro-route";
import { INTRO_INVITE_DISMISSED_KEY } from "@/lib/mascot/intro";
import { defaultSnapshot, type MascotSnapshot } from "@/lib/mascot/model";
import { mascotQueryKey } from "@/lib/mascot/query-key";
import { useAuthStore, type AuthUser } from "@/lib/stores/auth-store";
import { byTestId, click, installMiniDom, type MiniNode } from "@/test/mini-dom";

const originalFetch = globalThis.fetch;

function signIn(patch: Partial<AuthUser> = {}) {
  useAuthStore.setState({
    user: { id: "u1", onboarding_completed: true, features: { mascot: true }, ...patch } as AuthUser,
    loading: false,
  });
}

function fakeRouter(moves: string[]) {
  return {
    push: (href: string) => void moves.push(`push ${href}`),
    replace: (href: string) => void moves.push(`replace ${href}`),
    refresh: () => {},
    back: () => {},
    forward: () => {},
    prefetch: () => {},
  };
}

function app(client: QueryClient, moves: string[], children: ReactNode) {
  return (
    <AppRouterContext.Provider value={fakeRouter(moves)}>
      <NextIntlClientProvider locale="vi" messages={{}} timeZone="Asia/Ho_Chi_Minh">
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </NextIntlClientProvider>
    </AppRouterContext.Provider>
  );
}

function clientWith(patch: Partial<MascotSnapshot>) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  client.setQueryData(mascotQueryKey, { ...defaultSnapshot(), ...patch });
  return client;
}

/** Lets next/dynamic, react-query, and effects settle. */
async function settle(until: () => boolean = () => false) {
  for (let i = 0; i < 60 && !until(); i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
  }
}

async function mountNudge(host: MiniNode, client: QueryClient, moves: string[]) {
  // Imported after installMiniDom: next/dynamic picks its server stub when `window` is missing at load.
  const { BeDaIntroNudge } = await import("@/components/mascot/intro/be-da-intro-nudge");
  const root = createRoot(host as unknown as HTMLElement);
  await act(async () => root.render(app(client, moves, <BeDaIntroNudge />)));
  return root;
}

const shown = (host: MiniNode) => byTestId(host, "beda-intro-invite") != null;

describe("Bé Da invite card", { concurrency: false }, () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
    useAuthStore.setState({ user: null, loading: false });
  });

  it("shows the avatar, the line, a link to the intro, and a close button", () => {
    const html = renderToStaticMarkup(
      app(new QueryClient(), [], <BeDaIntroInvite locale="vi" gender="male" marks={[]} onDismiss={() => {}} />),
    );
    assert.match(html, /data-testid="be-da-figure"/);
    assert.match(html, /hair_boy_short\.svg/);
    assert.match(html, /Bé Da của bạn đang chờ trong phòng/);
    assert.match(html, />Gặp Bé Da ngay<\/a>/);
    assert.match(html, /href="\/goc-binh-yen\/gioi-thieu"/);
    assert.match(html, /aria-label="Để sau"/);
  });

  it("invites without redirecting, and «Để sau» lasts for the session only", async () => {
    const host = installMiniDom();
    const requests: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      requests.push(String(input));
      return new Response("{}", { status: 500 });
    }) as typeof fetch;
    signIn();
    const client = clientWith({ introSeen: false });
    const moves: string[] = [];

    let root = await mountNudge(host, client, moves);
    await settle(() => shown(host));
    assert.equal(shown(host), true);
    assert.deepEqual(moves, []);

    act(() => click(host, "beda-intro-invite-close"));
    assert.equal(shown(host), false);
    assert.equal(sessionStorage.getItem(INTRO_INVITE_DISMISSED_KEY), "u1");
    assert.equal(client.getQueryData<MascotSnapshot>(mascotQueryKey)?.introSeen, false);
    assert.deepEqual(requests, []);
    await act(async () => root.unmount());

    root = await mountNudge(host, client, moves);
    await settle();
    assert.equal(shown(host), false);
    await act(async () => root.unmount());

    signIn({ id: "u2" });
    root = await mountNudge(host, client, moves);
    await settle(() => shown(host));
    assert.equal(shown(host), true);
    await act(async () => root.unmount());
    assert.deepEqual(moves, []);
  });

  it("stays away once seen, on an older API, before onboarding, or with Bé Da off", async () => {
    const cases: [string, Partial<AuthUser>, boolean | null][] = [
      ["seen", {}, true],
      ["older API", {}, null],
      ["not onboarded", { onboarding_completed: false }, false],
      ["mascot off", { features: { mascot: false } }, false],
    ];
    for (const [name, user, introSeen] of cases) {
      const host = installMiniDom();
      signIn(user);
      const root = await mountNudge(host, clientWith({ introSeen }), []);
      await settle();
      assert.equal(shown(host), false, name);
      await act(async () => root.unmount());
    }
  });
});

describe("«Bỏ qua» on the intro route", { concurrency: false }, () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
    useAuthStore.setState({ user: null, loading: false });
    delete (globalThis as { DaDiarySession?: unknown }).DaDiarySession;
  });

  async function skipAsMale(bridge: string[] | null) {
    const host = installMiniDom();
    if (bridge) {
      Object.assign(globalThis, { DaDiarySession: { postMessage: (message: string) => bridge.push(message) } });
    }
    const posts: unknown[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      let data: unknown = {};
      if (url.endsWith("/api/v1/me/mascot/intro")) {
        posts.push(JSON.parse(String(init?.body)));
        data = { gender: "male", intro_seen: true };
      } else if (url.endsWith("/api/v1/me/mascot")) {
        data = { gender: null, intro_seen: false };
      }
      return new Response(JSON.stringify({ success: true, data }), {
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;
    signIn();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const moves: string[] = [];
    const root = createRoot(host as unknown as HTMLElement);
    await act(async () => root.render(app(client, moves, <BeDaIntroRoute />)));
    await settle(() => byTestId(host, "beda-gender-male") != null);
    act(() => click(host, "beda-gender-male"));
    act(() => click(host, "beda-intro-skip"));
    await settle(() => (bridge ? bridge.length > 0 : moves.length > 0));
    await settle();
    const seen = client.getQueryData<MascotSnapshot>(mascotQueryKey)?.introSeen;
    await act(async () => root.unmount());
    return { posts, moves, seen };
  }

  it("saves the picked gender, marks the intro seen, and opens the room", async () => {
    const { posts, moves, seen } = await skipAsMale(null);
    assert.deepEqual(posts, [{ gender: "male" }]);
    assert.equal(seen, true);
    assert.ok(moves.includes("replace /goc-binh-yen/game"), moves.join(", "));
  });

  it("tells the Android shell through DaDiarySession and does not navigate itself", async () => {
    const bridge: string[] = [];
    const { posts, moves } = await skipAsMale(bridge);
    assert.deepEqual(posts, [{ gender: "male" }]);
    assert.ok(bridge.length >= 1);
    assert.ok(bridge.every((message) => message === '{"type":"intro_done","gender":"male"}'));
    assert.deepEqual(moves, []);
  });
});
