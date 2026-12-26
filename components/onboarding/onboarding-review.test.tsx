import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { NextIntlClientProvider } from "next-intl";
import { createRoot, type Root } from "react-dom/client";

import { OnboardingReview } from "@/components/onboarding/onboarding-review";
import type { OnboardingReviewData } from "@/lib/onboarding/review-data";
import en from "@/messages/en.json";
import vi from "@/messages/vi.json";
import { installMiniDom, settle, type MiniNode } from "@/test/mini-dom";
import { textOf } from "@/test/routine-harness";

const router = { push() {}, replace() {}, refresh() {}, back() {}, forward() {}, prefetch() {} };

/** Stays installed: a late request must never reach the real API. */
globalThis.fetch = (async () => new Response("{}", { status: 404 })) as typeof fetch;

const catalogs = { vi, en };
let root: Root | null = null;

const review = (patch: Partial<OnboardingReviewData>): OnboardingReviewData => ({
  profileId: "sp1",
  isGuest: true,
  completedAt: "2026-12-20T10:00:00Z",
  skinType: "combo",
  undertone: "",
  goal: "glow",
  skillLevel: "beginner",
  concerns: [],
  photoUrls: [],
  photosSkipped: true,
  starter: null,
  coachingNotes: "",
  ...patch,
});

async function render(data: OnboardingReviewData, locale: "vi" | "en" = "vi") {
  const host: MiniNode = installMiniDom();
  const errors: string[] = [];
  mock.method(console, "error", (...args: unknown[]) => void errors.push(args.map(String).join(" ")));
  root = createRoot(host as unknown as HTMLElement);
  root.render(
    <AppRouterContext.Provider value={router}>
      <PathnameContext.Provider value="/onboarding">
        <NextIntlClientProvider locale={locale} messages={catalogs[locale]} timeZone="Asia/Ho_Chi_Minh">
          <QueryClientProvider client={new QueryClient()}>
            <OnboardingReview data={data} />
          </QueryClientProvider>
        </NextIntlClientProvider>
      </PathnameContext.Provider>
    </AppRouterContext.Provider>,
  );
  await settle(() => textOf(host).length > 0);
  return { text: textOf(host), missing: errors.filter((line) => line.includes("MISSING_MESSAGE")) };
}

describe("OnboardingReview profile values", { concurrency: false }, () => {
  afterEach(() => {
    root?.unmount();
    root = null;
    mock.restoreAll();
  });

  for (const locale of ["vi", "en"] as const) {
    for (const goal of ["cấp ẩm dịu nhẹ", "Giảm mụn. Dịu da"]) {
      it(`${locale}: shows the freeform goal «${goal}» verbatim`, async () => {
        const { text, missing } = await render(review({ goal }), locale);
        assert.ok(text.includes(goal), text);
        assert.equal(text.includes("onboarding."), false, text);
        assert.deepEqual(missing, []);
      });
    }

    it(`${locale}: translates every predefined goal`, async () => {
      for (const [id, label] of Object.entries(catalogs[locale].onboarding.goal)) {
        const { text, missing } = await render(review({ goal: id }), locale);
        assert.ok(text.includes(label), `${id}: ${text}`);
        assert.deepEqual(missing, []);
        root?.unmount();
        mock.restoreAll();
      }
    });
  }

  it("shows freeform skin type, undertone, experience and concerns as stored", async () => {
    const stored = {
      skinType: "da nhạy cảm theo mùa",
      undertone: "hơi ngả vàng",
      skillLevel: "mới tập được 2 tuần",
      concerns: ["bong tróc quanh mũi"],
    };
    const { text, missing } = await render(review(stored));
    for (const value of [stored.skinType, stored.undertone, stored.skillLevel, ...stored.concerns]) {
      assert.ok(text.includes(value), `${value}: ${text}`);
    }
    assert.equal(text.includes("onboarding."), false, text);
    assert.deepEqual(missing, []);
  });

  it("still translates known skin type, experience and concerns", async () => {
    const { text, missing } = await render(review({ concerns: ["dryness"] }));
    for (const label of [
      vi.onboarding.skinType.combo,
      vi.onboarding.skill.beginner.short,
      vi.onboarding.aiConcerns.dryness,
    ]) {
      assert.ok(text.includes(label), `${label}: ${text}`);
    }
    assert.deepEqual(missing, []);
  });
});
