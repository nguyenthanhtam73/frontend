import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, it } from "node:test";

import { BeDaProgressSheet } from "@/components/mascot/game/be-da-progress-sheet";
import type { ProgressTimelineDTO } from "@/lib/types/progress";
import vi from "../../../messages/vi.json";

function render(extra: Partial<Parameters<typeof BeDaProgressSheet>[0]> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const props: Parameters<typeof BeDaProgressSheet>[0] = {
    open: true,
    locale: "vi",
    onClose: () => undefined,
    onOpenJournal: () => undefined,
    ...extra,
  };
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        <BeDaProgressSheet {...props} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

const populatedData: ProgressTimelineDTO = {
  range_days: 30,
  to: "2026-06-01",
  total: 2,
  entries: [
    {
      id: "after",
      check_date: "2026-05-28",
      created_at: "2026-05-28T08:00:00Z",
      image_urls: ["/uploads/after.jpg"],
      status: "completed",
      gauges: { overall: 0.72 },
    },
    {
      id: "before",
      check_date: "2026-05-01",
      created_at: "2026-05-01T08:00:00Z",
      image_urls: ["/uploads/before.jpg"],
      status: "completed",
      gauges: { overall: 0.55 },
    },
  ],
  summary: {
    total_checks: 4,
    streak_days: 3,
    comparison: { trend: "up", headline_pct: 10 },
  },
};

describe("BeDa progress sheet", () => {
  it("shows compare state with real timeline fields only", () => {
    const html = render({ devPreview: { mode: "populated", data: populatedData } });
    assert.match(html, /data-testid="beda-progress-sheet"/);
    assert.match(html, /data-progress-view="compare"/);
    assert.match(html, /data-testid="beda-progress-compare"/);
    assert.match(html, /\/uploads\/after\.jpg/);
    assert.match(html, /\/uploads\/before\.jpg/);
    assert.match(html, /data-testid="beda-progress-delta"/);
    assert.match(html, /data-testid="beda-progress-range-30"/);
    assert.equal(html.includes("fake_score"), false);
  });

  it("shows single-photo populated state", () => {
    const html = render({
      devPreview: {
        mode: "single",
        data: {
          ...populatedData,
          entries: [populatedData.entries[0]],
        },
      },
    });
    assert.match(html, /data-progress-view="single"/);
    assert.match(html, /data-testid="beda-progress-single"/);
    assert.match(html, /data-testid="beda-progress-open-journal"/);
  });

  it("shows empty state with journal CTA, not error", () => {
    const html = render({
      devPreview: {
        mode: "empty",
        data: {
          range_days: 30,
          to: "2026-06-01",
          total: 0,
          entries: [],
          summary: { total_checks: 0, streak_days: 0 },
        },
      },
    });
    assert.match(html, /data-progress-view="empty"/);
    assert.match(html, /data-testid="beda-progress-empty-journal"/);
    assert.match(html, /Mở sổ nhật ký để chụp ngay/);
    assert.equal(html.includes("data-testid=\"beda-progress-load-error\""), false);
  });

  it("shows load error with retry, not empty", () => {
    const html = render({ devPreview: { mode: "load_error" } });
    assert.match(html, /data-progress-view="error"/);
    assert.match(html, /data-testid="beda-progress-retry-load"/);
    assert.match(html, /Thử lại/);
    assert.equal(html.includes("data-testid=\"beda-progress-empty\""), false);
  });

  it("exposes wall frame aria-label and overlay z-index in CSS", () => {
    const css = readFileSync(new URL("./be-da-game.css", import.meta.url), "utf8");
    assert.match(css, /\.beda-progress-overlay[\s\S]*z-index:\s*var\(--beda-room-overlay-z,\s*1200\)/);
    assert.match(css, /\.beda-progress-frame[\s\S]*left:\s*48%/);
    assert.match(css, /@media \(max-width: 400px\)[\s\S]*\.beda-progress-frame[\s\S]*left:\s*62%/);
    assert.match(css, /\.beda-progress-range-tab\.is-locked[\s\S]*#3f3229/);
    assert.match(css, /html\.dark \.beda-progress-stat strong[\s\S]*#f5ece6/);
    assert.match(css, /\.beda-progress-primary[\s\S]*#0f6b63/);
    assert.match(css, /\.beda-progress-frame[\s\S]*min-height:\s*44px/);
    assert.match(css, /html\.dark \.beda-progress-overlay \.beda-sheet-x/);
    assert.equal(/\.beda-progress-stat-label\s*\{[^}]*text-transform:\s*uppercase/.test(css), false);
    assert.equal(/\.beda-progress-photo-tag\s*\{[^}]*text-transform:\s*uppercase/.test(css), false);
    assert.match(css, /\.beda-sheet-skeleton-photo[\s\S]*aspect-ratio:\s*1/);
    assert.match(css, /\.beda-progress-overlay \.beda-progress-sheet\.beda-sheet[\s\S]*height:\s*var\(--beda-room-sheet-frame\)/);
  });
});