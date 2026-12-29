import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import {
  FIRST_TOUCH_STORAGE_KEY,
  getFirstTouch,
  referrerHostname,
  resetFirstTouchForTest,
  sanitizePath,
  withFirstTouch,
} from "./first-touch";
import {
  isSignupCta,
  resetTrafficForTest,
  trackGuideView,
  trackSignupCtaClick,
  trackToolUse,
  trackVisit,
} from "./traffic";

type Body = Record<string, string>;

const beacons: { url: string; body: Body }[] = [];
const nodeEnv = process.env.NODE_ENV;

const define = (name: string, value: unknown) =>
  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });

function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

function open(url: string, referrer = "") {
  const at = new URL(url);
  define("location", { hostname: at.hostname, pathname: at.pathname, search: at.search });
  define("document", { referrer });
}

beforeEach(() => {
  Object.assign(process.env, { NODE_ENV: "production" });
  beacons.length = 0;
  define("window", globalThis);
  define("localStorage", storage());
  define("sessionStorage", storage());
  define("navigator", {
    sendBeacon: (url: string, data: string) => {
      beacons.push({ url, body: JSON.parse(data) as Body });
      return true;
    },
  });
  resetFirstTouchForTest();
  resetTrafficForTest();
});

afterEach(() => {
  Object.assign(process.env, { NODE_ENV: nodeEnv });
});

describe("first touch", () => {
  it("keeps only the path and the referrer hostname", () => {
    open(
      "https://dadiary.vn/guides/mun?email=a@b.vn&token=secret#frag",
      "https://user:pw@www.google.com/search?q=private",
    );
    assert.deepEqual(getFirstTouch(), { landing_path: "/guides/mun", referrer: "www.google.com" });
    assert.doesNotMatch(localStorage.getItem(FIRST_TOUCH_STORAGE_KEY)!, /secret|private|@|pw/);
    assert.equal(sanitizePath("/en/caro/invite/AB12CD"), "/en/caro/invite");
    assert.equal(sanitizePath("/be-da/phong/DA7K2M?x=1"), "/be-da/phong");
    assert.equal(referrerHostname("android-app://com.zing.zalo/path"), "com.zing.zalo");
    assert.equal(referrerHostname("not a url"), "");
  });

  it("never overwrites the stored one", () => {
    open("https://dadiary.vn/guides/mun", "https://www.google.com/");
    getFirstTouch();
    resetFirstTouchForTest();
    open("https://dadiary.vn/pricing", "https://facebook.com/");
    assert.deepEqual(getFirstTouch(), { landing_path: "/guides/mun", referrer: "www.google.com" });
  });

  it("adds landing_path and referrer to signup, with or without ad params", () => {
    open("https://dadiary.vn/guides/mun");
    assert.deepEqual(withFirstTouch(undefined), { landing_path: "/guides/mun" });
    assert.deepEqual(withFirstTouch({ utm_source: "tiktok" }), {
      utm_source: "tiktok",
      landing_path: "/guides/mun",
    });
  });

  it("does not throw when storage is unavailable, and keeps the landing page in memory", () => {
    for (const name of ["localStorage", "sessionStorage"]) {
      Object.defineProperty(globalThis, name, {
        configurable: true,
        get() {
          throw new Error("blocked");
        },
      });
    }
    open("https://dadiary.vn/guides/mun", "https://bing.com/x");
    getFirstTouch();
    trackVisit();
    trackVisit();
    open("https://dadiary.vn/register");
    assert.deepEqual(withFirstTouch(undefined), { landing_path: "/guides/mun", referrer: "bing.com" });
    trackSignupCtaClick("/register");
    assert.deepEqual(
      beacons.map((b) => b.body.event),
      ["visit", "signup_cta_click"],
    );
  });
});

describe("traffic events", () => {
  it("sends nothing outside the production site", () => {
    for (const url of ["http://localhost:3000/guides", "https://dadiary-git-x.vercel.app/guides"]) {
      open(url);
      trackVisit();
      trackGuideView("/guides");
    }
    Object.assign(process.env, { NODE_ENV: "development" });
    open("https://dadiary.vn/guides");
    trackGuideView("/guides");
    assert.equal(beacons.length, 0);
  });

  it("sends one visit per session with that session's entry", () => {
    open("https://dadiary.vn/pricing?ref=1", "https://t.co/abc");
    trackVisit();
    resetTrafficForTest();
    trackVisit();
    assert.equal(beacons.length, 1);
    assert.match(beacons[0]!.url, /\/api\/v1\/analytics\/events$/);
    assert.deepEqual(beacons[0]!.body, { event: "visit", landing_path: "/pricing", referrer: "t.co" });

    define("sessionStorage", storage());
    resetTrafficForTest();
    open("https://www.dadiary.vn/en/guides");
    trackVisit();
    assert.deepEqual(beacons[1]!.body, { event: "visit", landing_path: "/en/guides", referrer: "" });
  });

  it("counts real guide pages only, under the stored first touch", () => {
    open("https://dadiary.vn/", "https://www.google.com/");
    getFirstTouch();
    for (const path of ["/guides", "/en/guides/da-nong-am", "/guides/mun", "/guides/nope", "/pricing"]) {
      trackGuideView(path);
    }
    assert.deepEqual(
      beacons.map((b) => b.body.path),
      ["/guides", "/en/guides/da-nong-am", "/guides/mun"],
    );
    assert.equal(beacons[0]!.body.landing_path, "/");
    assert.equal(beacons[0]!.body.referrer, "www.google.com");
  });

  it("counts each unordered ingredient pair once", () => {
    open("https://dadiary.vn/tools/kiem-tra-dung-chung-my-pham");
    trackToolUse("retinol", "bha");
    trackToolUse("bha", "retinol");
    trackToolUse("aha", "bha");
    assert.deepEqual(
      beacons.map((b) => [b.body.event, b.body.ingredient_a, b.body.ingredient_b]),
      [
        ["tool_use", "retinol", "bha"],
        ["tool_use", "aha", "bha"],
      ],
    );
  });

  it("recognises signup CTAs and skips signed-in clicks", () => {
    const element = (attrs: Record<string, string>) =>
      ({ getAttribute: (name: string) => attrs[name] ?? null }) as unknown as Element;
    for (const href of ["/register", "/register?next=%2Fcabinet", "/en/register?plan=premium"]) {
      assert.equal(isSignupCta(element({ href })), true, href);
    }
    assert.equal(isSignupCta(element({ href: "/onboarding", "data-signup-cta": "" })), true);
    for (const href of ["/login", "/registered", "/onboarding"]) {
      assert.equal(isSignupCta(element({ href })), false, href);
    }

    open("https://dadiary.vn/guides/mun");
    localStorage.setItem("dadiary_access_token", "token");
    trackSignupCtaClick("/guides/mun");
    assert.equal(beacons.length, 0);
  });

  it("falls back to a keepalive fetch and swallows its failure", async () => {
    const calls: RequestInit[] = [];
    define("navigator", {});
    define("fetch", (_url: string, init: RequestInit) => {
      calls.push(init);
      return Promise.reject(new Error("offline"));
    });
    open("https://dadiary.vn/");
    trackVisit();
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.keepalive, true);
    assert.equal(calls[0]!.credentials, "omit");
  });
});
