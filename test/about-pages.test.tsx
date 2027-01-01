import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { after, afterEach, describe, it } from "node:test";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext, SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { createTranslator, NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";

import LoginPage from "@/app/[locale]/(marketing)/login/page";
import RegisterPage from "@/app/[locale]/(marketing)/register/page";
import { AboutDaDiaryView } from "@/components/about/about-dadiary-view";
import { AccountCta } from "@/components/about/account-cta";
import {
  BeDaIntroView,
  CARE_LOOKS,
  LOBBY_LOOKS,
  OUTFIT_LOOKS,
  TREE_STAGES,
} from "@/components/about/be-da-intro-view";
import { beDaLayers } from "@/components/about/static-be-da";
import { SiteFooterNav } from "@/components/site/site-footer-nav";
import { TrafficTracker } from "@/components/site/traffic-tracker";
import { ToastProvider } from "@/hooks/use-toast";
import { isSignupCta } from "@/lib/analytics/traffic";
import { directAuthReturnPath } from "@/lib/auth/return-path";
import { mascotAssetPath } from "@/lib/mascot/asset-url";
import { treePlantSrc, treePotSrc } from "@/lib/mascot/game/room-tree";
import { postRegisterDestination } from "@/lib/onboarding/post-auth-destination";
import { buildSitemapEntries, FACEBOOK_PROFILE_URL, TIKTOK_PROFILE_URL } from "@/lib/seo";
import { isMarketingPath } from "@/lib/site-nav";
import { useAuthStore } from "@/lib/stores/auth-store";
import en from "@/messages/en.json";
import vi from "@/messages/vi.json";

import { installMiniDom, settle, type MiniNode } from "./mini-dom";
import { findAll } from "./react-tree";
import { until } from "./routine-harness";

let root: Root | null = null;
let pushed: { href: string; mascot: boolean | undefined }[] = [];
const beacons: Record<string, string>[] = [];
const nodeEnv = process.env.NODE_ENV;

const router = {
  push: (href: string) =>
    void pushed.push({ href, mascot: useAuthStore.getState().user?.features?.mascot }),
  replace() {},
  refresh() {},
  back() {},
  forward() {},
  prefetch() {},
};

// Never restored: a late effect must not reach the real API.
globalThis.fetch = (async (input: RequestInfo | URL) => {
  const url = String(input);
  const reply = (data: unknown) =>
    new Response(JSON.stringify({ success: true, data }), {
      headers: { "Content-Type": "application/json" },
    });
  // Like the backend: auth responses carry no `features`; only GET /me does.
  const user = { id: "u1", onboarding_completed: false };
  if (url.endsWith("/api/v1/me")) return reply({ ...user, features: { mascot: true } });
  if (/\/api\/v1\/auth\/(login|register|refresh)$/.test(url)) {
    return reply({ tokens: { access_token: "access", refresh_token: "refresh" }, user });
  }
  return reply(null);
}) as typeof fetch;

const provider = (locale: "vi" | "en", children: ReactNode, pathname = "/") => (
  <AppRouterContext.Provider value={router}>
    <PathnameContext.Provider value={pathname}>
      <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : vi} timeZone="Asia/Ho_Chi_Minh">
        {children}
      </NextIntlClientProvider>
    </PathnameContext.Provider>
  </AppRouterContext.Provider>
);

function beDaHtml(locale: "vi" | "en"): string {
  const t = createTranslator({ locale, messages: locale === "en" ? en : vi, namespace: "aboutBeDa" });
  return renderToStaticMarkup(provider(locale, <BeDaIntroView t={(key) => t(key as never)} locale={locale} />));
}

function aboutHtml(locale: "vi" | "en"): string {
  const messages = locale === "en" ? en : vi;
  const t = createTranslator({ locale, messages, namespace: "aboutDaDiary" });
  const tPrivacy = createTranslator({ locale, messages, namespace: "legal.privacy" });
  return renderToStaticMarkup(
    provider(
      locale,
      <AboutDaDiaryView
        t={(key) => t(key as never)}
        tPrivacy={(key) => tPrivacy(key as never)}
        locale={locale}
        supportEmail="support@dadiary.vn"
      />,
    ),
  );
}

const hrefs = (html: string) => [...html.matchAll(/<a [^>]*href="([^"]*)"/g)].map((match) => match[1]!);
const signupHrefs = (html: string) => hrefs(html).filter((href) => isSignupCta({ getAttribute: (name: string) => (name === "href" ? href : null) } as Element));

const strings = (node: unknown): string[] =>
  typeof node === "string" ? [node] : Object.values(node as object).flatMap(strings);

after(() => {
  Object.assign(process.env, { NODE_ENV: nodeEnv });
});

afterEach(() => {
  root?.unmount();
  root = null;
  useAuthStore.setState({ user: null, loading: false });
});

describe("Bé Da intro page", () => {
  it("server-renders signup buttons that return to /be-da, in both languages", () => {
    assert.deepEqual(signupHrefs(beDaHtml("vi")), ["/register?next=%2Fbe-da", "/register?next=%2Fbe-da"]);
    assert.deepEqual(signupHrefs(beDaHtml("en")), ["/en/register?next=%2Fbe-da", "/en/register?next=%2Fbe-da"]);
    assert.ok(beDaHtml("vi").includes(vi.aboutBeDa.title));
    assert.ok(beDaHtml("vi").includes('href="/ve-dadiary"'));
  });

  it("shows the two level gifts first, then the heart glasses and the one premium set", () => {
    assert.deepEqual(
      OUTFIT_LOOKS.map(({ key }) => vi.aboutBeDa.outfit[key as keyof typeof vi.aboutBeDa.outfit]),
      ["Băng đô hồng", "Kẹp sao", "Kính tim", "Bộ Spa Sáng Sớm"],
    );
    const worn = OUTFIT_LOOKS.map(({ look }) => beDaLayers(look, "vi").map((layer) => layer.src).join(" "));
    assert.match(worn[0]!, /accessory_pink_headband/);
    assert.doesNotMatch(worn[0]!, /accessory_star_clip/);
    assert.match(worn[1]!, /accessory_star_clip/);
    assert.doesNotMatch(worn[1]!, /accessory_pink_headband/);
    assert.match(worn[2]!, /acc_kinh_tim/);
    const elsewhere = [...CARE_LOOKS, ...LOBBY_LOOKS].flatMap(({ look }) => [look.outfit, look.hat, look.held]);
    assert.deepEqual(elsewhere.filter(Boolean), []);
  });

  it("draws Bé Da only from art that exists, without admin or streak-locked pieces", () => {
    const srcs = [
      ...[...CARE_LOOKS, ...OUTFIT_LOOKS, ...LOBBY_LOOKS].flatMap(({ look }) =>
        beDaLayers(look, "vi").map((layer) => layer.src),
      ),
      ...beDaLayers({ gender: "male" }, "vi").map((layer) => layer.src),
      ...TREE_STAGES.map(({ stage }) => treePlantSrc(stage)),
      treePotSrc(),
    ];
    for (const src of srcs) assert.ok(existsSync(`public${mascotAssetPath(src)}`), src);
    assert.doesNotMatch(srcs.join(" "), /ngoctrai|ao_thu\./);
    assert.doesNotMatch(beDaHtml("vi"), /ngoctrai|ao_thu\./);
  });

  it("says only what the game does: she glows, one tree gives boxes, AI is labelled", () => {
    const viCopy = strings([vi.aboutBeDa, vi.aboutDaDiary, vi.metadata.beDaIntroPage]).join("\n");
    const enCopy = strings([en.aboutBeDa, en.aboutDaDiary, en.metadata.beDaIntroPage]).join("\n");
    assert.doesNotMatch(viCopy, /lớn theo|lớn lên/iu);
    assert.doesNotMatch(enCopy, /grows with|who grows|Bé Da grows/i);
    assert.equal(
      vi.aboutBeDa.outfit.body,
      "Lên cấp 3 và 4, Bé Da được tặng phụ kiện. Trong cửa hàng còn nhiều món và bộ đồ khác để đổi bằng xu.",
    );
    assert.equal(
      vi.aboutBeDa.tree.body,
      "Cùng bạn bè tưới một cây chung, mỗi người một lượt mỗi ngày. Cây lên bậc thì cả phòng nhận quà, riêng Cây lá xanh lên bậc cao nhất sẽ có hộp quà.",
    );
    assert.match(en.aboutBeDa.tree.body, /only the leaf tree has a gift box at its highest stage/);
    assert.doesNotMatch(vi.aboutBeDa.outfit.body + en.aboutBeDa.outfit.body, /hộp quà|gift box/i);
    assert.match(vi.aboutBeDa.lobby.body, /ghi rõ là AI/u);
    assert.match(en.aboutBeDa.lobby.body, /labelled AI/);
  });

  it("keeps the copy rules: no «routine», betting, rankings, player counts, or price talk", () => {
    const viCopy = strings([vi.aboutBeDa, vi.metadata.beDaIntroPage]).join("\n");
    const enCopy = strings([en.aboutBeDa, en.metadata.beDaIntroPage]).join("\n");
    assert.doesNotMatch(viCopy, /routine|hàng rào|beta|cược|caro|xếp hạng|bảng|người chơi|miễn phí|giá|\d\s?đ(?![\p{L}])/iu);
    assert.doesNotMatch(enCopy, /routine|beta|\bbet\b|wager|caro|rank|leaderboard|players|\bfree\b|price/i);
  });
});

describe("About DaDiary page", () => {
  it("quotes the privacy page word for word and links to it", () => {
    for (const [locale, messages] of [["vi", vi], ["en", en]] as const) {
      const html = aboutHtml(locale);
      const text = html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
      const { photos, ai, medical } = messages.legal.privacy;
      for (const sentence of photos.body.split(/(?<=\.)\s+/)) assert.ok(text.includes(sentence), sentence);
      assert.ok(text.includes(ai.body));
      assert.ok(text.includes(medical.body));
      assert.ok(hrefs(html).includes(locale === "en" ? "/en/privacy" : "/privacy"));
    }
  });

  it("shows the public contact channels and a signup button", () => {
    const links = hrefs(aboutHtml("vi"));
    for (const href of ["mailto:support@dadiary.vn", FACEBOOK_PROFILE_URL, TIKTOK_PROFILE_URL]) {
      assert.ok(links.includes(href), href);
    }
    assert.deepEqual(signupHrefs(aboutHtml("vi")), ["/register", "/register"]);
    assert.doesNotMatch(strings([vi.aboutDaDiary, en.aboutDaDiary]).join("\n"), /hàng rào|\bbeta\b/i);
  });
});

describe("site chrome", () => {
  it("lists both pages in the sitemap for both languages", () => {
    const urls = buildSitemapEntries().map((entry) => entry.url.replace(/^https?:\/\/[^/]+/, ""));
    for (const url of [
      "/gioi-thieu-be-da",
      "/en/gioi-thieu-be-da",
      "/ve-dadiary",
      "/en/ve-dadiary",
      "/hoi-dap",
      "/en/hoi-dap",
    ]) {
      assert.ok(urls.includes(url), url);
    }
  });

  it("links both pages from the footer and keeps guest chrome on them", () => {
    installMiniDom();
    const html = renderToStaticMarkup(provider("vi", <SiteFooterNav />, "/pricing"));
    assert.ok(hrefs(html).includes("/gioi-thieu-be-da"));
    assert.ok(hrefs(html).includes("/ve-dadiary"));
    assert.equal(isMarketingPath("/gioi-thieu-be-da"), true);
    assert.equal(isMarketingPath("/ve-dadiary"), true);
  });

  it("sends a signed-in visitor straight to /be-da", async () => {
    const host = installMiniDom();
    useAuthStore.setState({ user: { id: "u1" } as never, loading: false });
    root = createRoot(host as unknown as Element);
    root.render(
      provider("vi", <AccountCta signupHref="/register?next=%2Fbe-da" memberHref="/be-da" signupLabel="a" memberLabel="b" />),
    );
    const href = () => findAll(host, ({ node }) => node.nodeName === "A")[0]?.props.href;
    await until(() => href() === "/be-da", "member link");
  });

  it("counts a visit and a signup click with the page path, and no guide_view", async () => {
    Object.assign(process.env, { NODE_ENV: "production" });
    for (const path of ["/gioi-thieu-be-da", "/en/ve-dadiary"]) {
      const host: MiniNode = installMiniDom();
      const listeners = new Map<string, (event: unknown) => void>();
      const define = (name: string, value: unknown) =>
        Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
      define("location", { hostname: "dadiary.vn", pathname: path, search: "", hash: "" });
      define("navigator", {
        sendBeacon: (_url: string, data: string) => (beacons.push(JSON.parse(data)), true),
      });
      Object.assign(document, {
        referrer: "",
        addEventListener: (type: string, listener: (event: unknown) => void) => listeners.set(type, listener),
        removeEventListener() {},
      });
      root = createRoot(host as unknown as Element);
      root.render(provider("vi", <TrafficTracker />, path));
      await until(() => listeners.has("click"), "tracker");
      await settle();
      const cta = { getAttribute: (name: string) => (name === "href" ? "/register?next=%2Fbe-da" : null) };
      listeners.get("click")!({ type: "click", button: 0, target: { closest: () => cta } });
      root.unmount();
      root = null;
    }
    assert.ok(beacons.some((body) => body.event === "visit"));
    assert.deepEqual(
      beacons.filter((body) => body.event === "signup_cta_click").map((body) => body.path),
      ["/gioi-thieu-be-da", "/en/ve-dadiary"],
    );
    assert.equal(beacons.filter((body) => body.event === "guide_view").length, 0);
    Object.assign(process.env, { NODE_ENV: nodeEnv });
  });
});

describe("signup returns to /be-da", () => {
  it("honors next=/be-da ahead of the first check-in", () => {
    assert.equal(directAuthReturnPath("/be-da"), "/be-da");
    assert.equal(directAuthReturnPath("https://evil.com/be-da"), null);
    assert.equal(
      postRegisterDestination({
        claimed: false,
        hadClaimableGuest: false,
        claimedCheckIn: false,
        user: { id: "u1", onboarding_completed: false },
        returnPath: "/be-da",
      }),
      "/be-da",
    );
  });

  async function submit(page: ReactNode, fill: Record<string, string>): Promise<MiniNode> {
    const host = installMiniDom("next=%2Fbe-da");
    Object.assign(globalThis, { dispatchEvent: () => true });
    pushed = [];
    root = createRoot(host as unknown as Element);
    root.render(
      provider(
        "vi",
        <SearchParamsContext.Provider value={new URLSearchParams("next=%2Fbe-da")}>
          <ToastProvider>{page}</ToastProvider>
        </SearchParamsContext.Provider>,
      ),
    );
    const form = () => findAll(host, ({ node }) => node.nodeName === "FORM")[0];
    await until(() => form() != null, "form");
    for (const [id, value] of Object.entries(fill)) {
      const input = findAll(host, ({ props }) => props.id === id)[0]!;
      (input.props.onChange as (event: { target: { value: string } }) => void)({ target: { value } });
    }
    await settle();
    (form()!.props.onSubmit as (event: { preventDefault(): void }) => void)({ preventDefault() {} });
    await until(() => pushed.length > 0, "navigation");
    return host;
  }

  it("opens /be-da after register with features already loaded, and the login link keeps next", async () => {
    const host = await submit(<RegisterPage />, {
      "register-email": "ban@example.com",
      "register-password": "mat-khau-123",
    });
    assert.deepEqual(pushed, [{ href: "/be-da", mascot: true }]);
    const links = findAll(host, ({ node }) => node.nodeName === "A").map(({ props }) => props.href);
    assert.ok(links.includes("/login?next=%2Fbe-da"), links.join(" "));
  });

  it("does the same after switching to login", async () => {
    await submit(<LoginPage />, {});
    assert.deepEqual(pushed, [{ href: "/be-da", mascot: true }]);
  });
});
