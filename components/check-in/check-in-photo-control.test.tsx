import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { NextIntlClientProvider } from "next-intl";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";

import { CheckInForm } from "@/components/check-in/check-in-form";
import { CheckInPageHero } from "@/components/check-in/check-in-page-hero";
import { ToastProvider } from "@/hooks/use-toast";
import { setAuthTokens } from "@/lib/auth-token";
import { readPersistedGuestCheckIn } from "@/lib/check-in/guest-check-in-persist";
import { usePrivacyStore } from "@/lib/stores/privacy-store";
import vi from "@/messages/vi.json";
import { byTestId, click, installMiniDom, settle, type MiniNode } from "@/test/mini-dom";
import { findAll } from "@/test/react-tree";
import { textOf, until } from "@/test/routine-harness";

const router = { push() {}, replace() {}, refresh() {}, back() {}, forward() {}, prefetch() {} };
let root: Root | null = null;
let returningUser = false;

// Never restored: a late effect must not reach the real API.
globalThis.fetch = (async (input: RequestInfo | URL) => {
  const data =
    returningUser && String(input).includes("/streak")
      ? { current_streak: 3, longest_streak: 3, first_check_in_date: "2026-12-01" }
      : null;
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}) as typeof fetch;

function tree(node: React.ReactNode) {
  return (
    <AppRouterContext.Provider value={router}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
          <ToastProvider>{node}</ToastProvider>
        </NextIntlClientProvider>
      </QueryClientProvider>
    </AppRouterContext.Provider>
  );
}

async function mount({ signedIn = false } = {}): Promise<MiniNode> {
  const host = installMiniDom();
  returningUser = signedIn;
  if (signedIn) setAuthTokens("access", "refresh", { emit: false });
  usePrivacyStore.getState().reset();
  root = createRoot(host as unknown as HTMLElement);
  root.render(tree(<CheckInForm />));
  await settle(() => byTestId(host, "checkin-mode-skip") != null);
  return host;
}

/** Labels of every button that picks between a photo and no photo. */
function photoChoiceButtons(host: MiniNode): string[] {
  return findAll(host, ({ node }) => node.nodeName === "BUTTON")
    .map(({ node }) => textOf(node))
    .filter((label) => /không (cần |dùng )?ảnh|không chụp|bỏ chụp|có ảnh|ảnh da hôm nay/i.test(label));
}

const BOTH_MODES = ["Ghi có ảnh", "Ghi không ảnh"];

describe("/check-in hero", () => {
  it("shows a short subtitle without explainer tiles", () => {
    const html = renderToStaticMarkup(tree(<CheckInPageHero part="details" />));
    assert.ok(html.includes(vi.checkIn.pageSub));
    assert.equal(html.includes(vi.checkIn.heroStepCoach), false);
    assert.equal(html.includes(vi.checkIn.heroStepSafety), false);
  });
});

describe("/check-in photo / no-photo control", { concurrency: false }, () => {
  afterEach(() => {
    root?.unmount();
    root = null;
  });

  it("is the only choice on the page in both modes", async () => {
    const host = await mount();
    assert.deepEqual(photoChoiceButtons(host), BOTH_MODES);
    assert.ok(byTestId(host, "checkin-capture-front"));

    click(host, "checkin-mode-skip");
    await settle(() => byTestId(host, "checkin-capture-front") == null);
    assert.equal(byTestId(host, "checkin-mode-skip")?.["aria-selected"], true);
    assert.equal(byTestId(host, "checkin-capture-front"), null);
    assert.deepEqual(photoChoiceButtons(host), BOTH_MODES);

    click(host, "checkin-mode-photo");
    await settle(() => byTestId(host, "checkin-capture-front") != null);
    assert.equal(byTestId(host, "checkin-mode-photo")?.["aria-selected"], true);
    assert.ok(byTestId(host, "checkin-capture-front"));
  });

  it("lets a first check-in be saved without a photo or tags", async () => {
    const host = await mount();
    assert.equal(byTestId(host, "checkin-submit")?.disabled, true);

    click(host, "checkin-mode-skip");
    await settle(() => byTestId(host, "checkin-submit")?.disabled === false);
    const [form] = findAll(host, ({ node }) => node.nodeName === "FORM");
    (form!.props.onSubmit as (e: { preventDefault(): void }) => void)({ preventDefault() {} });
    await until(() => readPersistedGuestCheckIn() != null, "saved check-in");

    assert.equal(readPersistedGuestCheckIn()?.skipMode, true);
    assert.equal(readPersistedGuestCheckIn()?.userNote, vi.checkIn.d0SkipDefaultNote);
  });

  it("does not show a locked Premium+ angle slot for a returning user", async () => {
    const host = await mount({ signedIn: true });
    await settle(() => textOf(host).includes(vi.checkIn.photoTitle));
    assert.equal(textOf(host).includes(vi.checkIn.photoAngleLockedCta), false);
    assert.equal(textOf(host).includes(vi.checkIn.photoAngleLockedHint), false);
  });

  it("still asks a returning user for a tag or note", async () => {
    const host = await mount({ signedIn: true });
    await settle(() => textOf(host).includes(vi.checkIn.photoHint));

    click(host, "checkin-mode-skip");
    await settle(() => byTestId(host, "checkin-capture-front") == null);
    assert.equal(byTestId(host, "checkin-submit")?.disabled, true);

    click(host, "checkin-condition-oily");
    await settle(() => byTestId(host, "checkin-submit")?.disabled === false);
    assert.equal(byTestId(host, "checkin-submit")?.disabled, false);
  });

  it("uses 44px-tall feeling chips", async () => {
    const host = await mount({ signedIn: true });
    await settle(() => byTestId(host, "checkin-condition-oily") != null);
    const chip = byTestId(host, "checkin-condition-oily");
    assert.ok(String(chip?.className).includes("min-h-11"));
  });

  it("uses the new inflammation chip label", async () => {
    const host = await mount({ signedIn: true });
    await settle(() => byTestId(host, "checkin-condition-inflammation") != null);
    assert.ok(textOf(host).includes(vi.checkIn.conditions.inflammation));
  });

  it("says one face photo is enough at most once on the form", async () => {
    const host = await mount();
    await settle(() => byTestId(host, "checkin-capture-front") != null);
    const phrase = "Một tấm ảnh mặt là đủ";
    const matches = textOf(host).split(phrase).length - 1;
    assert.ok(matches <= 1, `expected ≤1 occurrence, got ${matches}`);
  });
});
