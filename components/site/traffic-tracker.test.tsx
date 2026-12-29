import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { NextIntlClientProvider } from "next-intl";
import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";

import { LandingStartCta } from "@/components/landing/landing-start-cta";
import { TrafficTracker } from "@/components/site/traffic-tracker";
import { CompatibilityChecker } from "@/components/tools/compatibility-checker";
import { byTestId, click, installMiniDom, settle } from "@/test/mini-dom";

type Body = Record<string, string>;
type Listener = (event: unknown) => void;

const beacons: Body[] = [];
const listeners = new Map<string, Set<Listener>>();
const nodeEnv = process.env.NODE_ENV;
const router = { push() {}, replace() {}, refresh() {}, back() {}, forward() {}, prefetch() {} };

const define = (name: string, value: unknown) =>
  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });

function install(pathname: string) {
  const host = installMiniDom();
  define("location", { hostname: "dadiary.vn", pathname, search: "", hash: "" });
  define("history", { replaceState() {} });
  define("matchMedia", () => ({ matches: true }));
  define("navigator", {
    sendBeacon: (_url: string, data: string) => {
      beacons.push(JSON.parse(data) as Body);
      return true;
    },
  });
  const createElement = document.createElement.bind(document);
  Object.assign(document, {
    referrer: "https://www.google.com/",
    createElement: (name: string) => Object.assign(createElement(name), { scrollIntoView() {} }),
    addEventListener: (type: string, listener: Listener) =>
      listeners.set(type, (listeners.get(type) ?? new Set()).add(listener)),
    removeEventListener: (type: string, listener: Listener) => listeners.get(type)?.delete(listener),
  });
  return host;
}

const tree = (pathname: string, children: ReactNode) => (
  <StrictMode>
    <AppRouterContext.Provider value={router}>
      <PathnameContext.Provider value={pathname}>
        <NextIntlClientProvider locale="vi" messages={{}} timeZone="Asia/Ho_Chi_Minh">
          {children}
        </NextIntlClientProvider>
      </PathnameContext.Provider>
    </AppRouterContext.Provider>
  </StrictMode>
);

const events = (name: string) => beacons.filter((body) => body.event === name);

after(() => {
  Object.assign(process.env, { NODE_ENV: nodeEnv });
});

describe("traffic wiring", () => {
  it("sends one visit, one view per guide page, and counts CTA clicks", async () => {
    const host = install("/guides");
    Object.assign(process.env, { NODE_ENV: "production" });
    const root = createRoot(host as unknown as Element);
    root.render(tree("/guides", <TrafficTracker />));
    await settle(() => events("guide_view").length > 0);
    root.render(tree("/guides", <TrafficTracker />));
    await settle();
    assert.equal(events("visit").length, 1);
    assert.equal(events("guide_view").length, 1);

    Object.assign(location, { pathname: "/guides/mun" });
    root.render(tree("/guides/mun", <TrafficTracker />));
    await settle(() => events("guide_view").length > 1);
    assert.deepEqual(
      events("guide_view").map((body) => body.path),
      ["/guides", "/guides/mun"],
    );

    const clickOn = (href: string, type = "click", button = 0) => {
      const cta = { getAttribute: (name: string) => (name === "href" ? href : null) };
      listeners.get(type)?.forEach((run) => run({ type, button, target: { closest: () => cta } }));
    };
    clickOn("/register");
    clickOn("/pricing");
    clickOn("/register", "auxclick", 2);
    assert.equal(events("signup_cta_click").length, 1);
    clickOn("/register", "auxclick", 1);
    assert.equal(events("signup_cta_click").length, 2);
    assert.equal(events("signup_cta_click")[0]!.path, "/guides/mun");
    root.unmount();
  });

  it("counts a chosen pair once and ignores a shared link", async () => {
    const host = install("/tools/kiem-tra-dung-chung-my-pham");
    Object.assign(location, { search: "?a=aha&b=bha" });
    Object.assign(process.env, { NODE_ENV: "production" });
    beacons.length = 0;
    const root = createRoot(host as unknown as Element);
    root.render(tree("/tools/kiem-tra-dung-chung-my-pham", <CompatibilityChecker locale="vi" />));
    await settle(() => byTestId(host, "slot-a")?.["aria-pressed"] === false);
    assert.equal(events("tool_use").length, 0);

    const tap = async (testId: string) => {
      click(host, testId);
      await settle(() => false);
    };
    await tap("quick-retinol-bha");
    await tap("quick-retinol-bha");
    await tap("quick-vitamin-c-niacinamide");
    await tap("quick-retinol-bha");
    assert.deepEqual(
      events("tool_use").map((body) => `${body.ingredient_a}+${body.ingredient_b}`),
      ["retinol+bha", "vitamin-c+niacinamide"],
    );
    root.unmount();
  });

  it("marks the start buttons as signup CTAs", async () => {
    const host = install("/guides/mun");
    const root = createRoot(host as unknown as Element);
    root.render(tree("/guides/mun", <LandingStartCta data-testid="start">x</LandingStartCta>));
    await settle(() => byTestId(host, "start") !== null);
    assert.equal(byTestId(host, "start")?.["data-signup-cta"], "");
    root.unmount();
  });
});
