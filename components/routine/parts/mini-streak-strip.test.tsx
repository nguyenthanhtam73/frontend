import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { createTranslator } from "next-intl";
import { createRoot, type Root } from "react-dom/client";

import { MiniStreakStrip } from "@/components/routine/parts/mini-streak-strip";
import en from "@/messages/en.json";
import vi from "@/messages/vi.json";
import { installMiniDom, settle } from "@/test/mini-dom";
import { textOf } from "@/test/routine-harness";

let root: Root | null = null;

async function render(locale: "vi" | "en", streakDays: number): Promise<string> {
  const t = createTranslator({ locale, messages: locale === "vi" ? vi : en, namespace: "routine" });
  const host = installMiniDom();
  root = createRoot(host as unknown as HTMLElement);
  root.render(
    <MiniStreakStrip
      history={{ range_days: 14, entries: [], streak_days: streakDays, completion_avg: 0 }}
      todayISO="2026-12-26"
      todayDot
      labels={{
        streak: (n) => t("historyStreak", { n }),
        today: "·",
        yesterday: "·",
        openHistory: "",
      }}
    />,
  );
  await settle(() => textOf(host).length > 0);
  return textOf(host);
}

describe("MiniStreakStrip heading", { concurrency: false }, () => {
  afterEach(() => {
    root?.unmount();
    root = null;
  });

  for (const days of [0, 3]) {
    it(`says «Chuỗi ${days} ngày» with the unit once`, async () => {
      const text = await render("vi", days);
      assert.ok(text.startsWith(`Chuỗi ${days} ngày`), text);
      assert.equal(text.match(/ngày/g)?.length, 1, text);
    });

    it(`says «${days}-day streak» with no extra unit`, async () => {
      const text = await render("en", days);
      assert.ok(text.startsWith(`${days}-day streak`), text);
      assert.equal(text.match(/day/g)?.length, 1, text);
    });
  }
});
