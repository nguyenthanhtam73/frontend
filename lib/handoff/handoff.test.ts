import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { handoffHeaders } from "@/lib/handoff/headers";
import { detectInAppBrowser, detectMobileOs } from "@/lib/handoff/in-app-browser";
import {
  chromeIntentHref,
  externalOpener,
  handoffReturnPath,
  handoffUrl,
  isHandoffPath,
  readHandoffToken,
  safariHref,
} from "@/lib/handoff/links";
import { HANDOFF_CAPTURE_SCRIPT } from "@/lib/handoff/token";
import { shouldBypassServiceWorker } from "@/lib/pwa/sw-policy";

const IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const WEBVIEW =
  "Mozilla/5.0 (Linux; Android 14; SM-A546E; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/128.0 Mobile Safari/537.36";

const AGENTS = {
  facebookIos: `${IOS} [FBAN/FBIOS;FBAV/480.0.0.28.109;FBSV/18.1;]`,
  facebookAndroid: `${WEBVIEW} [FB_IAB/FB4A;FBAV/480.0.0.54.88;]`,
  messengerIos: `${IOS} [FBAN/MessengerForiOS;FBAV/480.0;]`,
  messengerAndroid: `${WEBVIEW} [FB_IAB/Orca-Android;FBAV/480.0;]`,
  tiktokIos: `${IOS} musical_ly_37.0.0 JsSdk/2.0 BytedanceWebview/d8a21c6`,
  tiktokAndroid: `${WEBVIEW} trill_370005 JsSdk/1.0 NetType/WIFI Channel/googleplay BytedanceWebview/d8a21c6`,
  zaloIos: `${IOS} Zalo iOS/24.11.01 ZaloTheme/light ZaloLanguage/vn`,
  zaloAndroid: `${WEBVIEW} Zalo android/24110 ZaloTheme/light ZaloLanguage/vn`,
};

const TOKEN = "A".repeat(20) + "b-_9".repeat(5) + "xyz";

describe("in-app browser detection", () => {
  it("names the Facebook, Messenger, TikTok and Zalo browsers", () => {
    for (const [key, ua] of Object.entries(AGENTS)) {
      assert.equal(detectInAppBrowser(ua), key.replace(/(Ios|Android)$/, ""), key);
      assert.equal(detectMobileOs(ua), key.endsWith("Ios") ? "ios" : "android", key);
    }
  });

  it("leaves real browsers, DaDiary's app and other WebViews alone", () => {
    for (const ua of [
      `${IOS} Safari/604.1`,
      "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Mobile Safari/537.36",
      WEBVIEW,
      `${WEBVIEW} DaDiaryAndroid/1.0`,
      `${WEBVIEW} DaDiaryAndroid/1.0 Zalo`,
      `${IOS} Instagram 350.0 [FBAN/x]`,
    ]) {
      assert.equal(detectInAppBrowser(ua), null, ua);
    }
  });
});

describe("handoff links", () => {
  it("keeps the token in the fragment, and in the query only for an intent", () => {
    const url = handoffUrl("https://dadiary.vn", "en", TOKEN);
    assert.equal(url, `https://dadiary.vn/en/handoff#t=${TOKEN}`);
    assert.equal(readHandoffToken(url), TOKEN);
    assert.equal(
      chromeIntentHref(url),
      `intent://dadiary.vn/en/handoff?t=${TOKEN}#Intent;scheme=https;package=com.android.chrome;end`,
    );
    assert.equal(safariHref(url), `x-safari-https://dadiary.vn/en/handoff#t=${TOKEN}`);
    assert.equal(readHandoffToken(`https://dadiary.vn/handoff?t=${TOKEN}`), TOKEN);
    assert.equal(readHandoffToken("https://dadiary.vn/handoff#t=short"), null);
    assert.equal(readHandoffToken("https://dadiary.vn/handoff#t=<script>alert(1)</script>"), null);
  });

  it("offers a one-tap link only where one is reported to work", () => {
    const url = "https://dadiary.vn/handoff";
    const opener = (ua: string) =>
      externalOpener({ app: detectInAppBrowser(ua)!, os: detectMobileOs(ua), userAgent: ua, url });
    assert.equal(opener(AGENTS.facebookAndroid)?.primary, true);
    assert.equal(opener(AGENTS.zaloAndroid)?.primary, true);
    assert.equal(opener(AGENTS.tiktokAndroid)?.primary, false);
    assert.match(opener(AGENTS.facebookIos)!.href, /^x-safari-https:/);
    assert.equal(opener(AGENTS.facebookIos.replace("OS 18_1", "OS 16_6")), null);
    assert.equal(opener(AGENTS.tiktokIos), null);
    assert.equal(opener(AGENTS.zaloIos), null);
    assert.equal(opener(AGENTS.messengerIos), null);
  });

  it("re-checks the return path", () => {
    assert.equal(handoffReturnPath("/progress?tab=1"), "/progress?tab=1");
    for (const bad of [
      null,
      "",
      "/",
      "//evil.test",
      "https://evil.test",
      "/check-in/../admin",
      "/check-in/%2e%2e/admin",
      "/check-in\\evil",
      "/check-in//evil",
      "/handoff",
    ]) {
      assert.equal(handoffReturnPath(bad), "/check-in", String(bad));
    }
  });
});

describe("keeping the token away from everything else", () => {
  const run = (href: string) => {
    const url = new URL(href);
    const replaced: string[] = [];
    const window = {
      location: { pathname: url.pathname, search: url.search, hash: url.hash },
      history: { replaceState: (_s: unknown, _t: string, next: string) => replaced.push(next) },
    } as { __dadiaryHandoffToken?: string; location: object; history: object };
    new Function("window", HANDOFF_CAPTURE_SCRIPT)(window);
    return { token: window.__dadiaryHandoffToken, replaced };
  };

  it("strips it from the fragment or query before the app loads", () => {
    assert.deepEqual(run(`https://dadiary.vn/handoff?next=%2Fcheck-in#t=${TOKEN}`), {
      token: TOKEN,
      replaced: ["/handoff?next=%2Fcheck-in"],
    });
    assert.deepEqual(run(`https://dadiary.vn/en/handoff?t=${TOKEN}&utm_source=x`), {
      token: TOKEN,
      replaced: ["/en/handoff"],
    });
    assert.deepEqual(run(`https://dadiary.vn/check-in?t=${TOKEN}`), {
      token: undefined,
      replaced: [],
    });
  });

  it("is never cached, indexed or referred", () => {
    for (const p of ["/handoff", "/en/handoff", "/vi/handoff"]) {
      assert.equal(isHandoffPath(p), true);
      assert.equal(shouldBypassServiceWorker(new URL(`https://dadiary.vn${p}?t=x`)), true);
    }
    assert.equal(isHandoffPath("/handoffs"), false);

    const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
    const sw = fs.readFileSync(path.join(root, "public/sw.js"), "utf8");
    const bypass = sw.indexOf("handoff\\/?$/.test(url.pathname)) return;");
    assert.ok(bypass > 0 && bypass < sw.indexOf("if (isStaticAsset(url))"));

    const layout = fs.readFileSync(path.join(root, "app/[locale]/layout.tsx"), "utf8");
    for (const tag of ["MetaPixel", "TikTokPixel", "AdAttributionCapture", "TrafficTracker", "Analytics"]) {
      const at = layout.indexOf(`<${tag} />`);
      assert.ok(layout.lastIndexOf("<HideOnHandoff>", at) > layout.lastIndexOf("</HideOnHandoff>", at), tag);
    }
    assert.ok(layout.indexOf("HANDOFF_CAPTURE_SCRIPT }}") < layout.indexOf("<body"));

    const headers = Object.fromEntries(handoffHeaders()[0]!.headers.map((h) => [h.key, h.value]));
    assert.equal(headers["Referrer-Policy"], "no-referrer");
    assert.equal(headers["X-Robots-Tag"], "noindex, nofollow");
  });
});
