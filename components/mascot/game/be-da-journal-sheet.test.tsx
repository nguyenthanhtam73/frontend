import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, it } from "node:test";

import { BeDaJournalSheet } from "@/components/mascot/game/be-da-journal-sheet";
import {
  BEDA_JOURNAL_CONDITION_IDS,
  BEDA_JOURNAL_SYMPTOM_IDS,
} from "@/lib/mascot/game/beda-journal";
import vi from "../../../messages/vi.json";

function render(extra: Partial<Parameters<typeof BeDaJournalSheet>[0]> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const props: Parameters<typeof BeDaJournalSheet>[0] = {
    open: true,
    locale: "vi",
    onClose: () => undefined,
    ...extra,
  };
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        <BeDaJournalSheet {...props} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe("BeDa journal sheet", () => {
  it("renders redesigned form with sentence-case sections and collapsed symptoms", () => {
    const html = render({ devPreview: { mode: "form" } });
    assert.match(html, /data-testid="beda-journal-form"/);
    assert.match(html, /Cảm giác da hôm nay/);
    assert.match(html, /data-testid="beda-journal-symptoms-toggle"/);
    assert.equal(html.includes("CẢM NHẬN"), false);
    assert.equal(html.includes('data-testid="beda-journal-symptoms"'), false);
    for (const id of BEDA_JOURNAL_CONDITION_IDS) {
      assert.match(html, new RegExp(`data-testid="beda-journal-condition-${id}"`));
    }
    assert.equal(html.includes("data-testid=\"beda-journal-symptom-"), false);
    assert.equal(BEDA_JOURNAL_SYMPTOM_IDS.length > 0, true);
    assert.equal(html.includes('data-testid="beda-journal-need-tags"'), false);
    assert.equal(html.includes("hoặc viết ghi chú ngắn"), false);
  });

  it("shows skeleton and hides submit while loading", () => {
    const pending = render();
    assert.match(pending, /data-journal-view="loading"/);
    assert.match(pending, /data-testid="beda-journal-skeleton"/);
    assert.equal(pending.includes('data-testid="beda-journal-submit"'), false);
  });

  it("locks stable sheet frame height in CSS", () => {
    const css = readFileSync(new URL("./be-da-game.css", import.meta.url), "utf8");
    assert.match(css, /--beda-room-sheet-frame/);
    assert.match(css, /\.beda-journal-overlay \.beda-journal-sheet\.beda-sheet[\s\S]*height:\s*var\(--beda-room-sheet-frame\)/);
    assert.match(css, /\.beda-journal-sheet-body[\s\S]*padding:[^;]*28px/);
    assert.match(css, /html\.dark \.beda-mission-overlay \.beda-step/);
    assert.match(css, /html\.dark \.beda-mission-overlay \.beda-sheet-x/);
    assert.match(css, /html\.dark \.beda-sheet-skeleton-label[\s\S]*rgba\(255,\s*255,\s*255,\s*0\.08\)/);
    assert.match(css, /--beda-room-sheet-frame:[\s\S]*100dvh - var\(--beda-hud-clearance\)/);
  });

  it("keeps symptoms collapsed with selected badge visible", () => {
    const html = render({
      devPreview: {
        mode: "form",
        symptomsPreview: { panelOpen: false, symptomIds: ["itching"] },
      },
    });
    assert.equal(html.includes('data-testid="beda-journal-symptoms"'), false);
    assert.match(html, /data-testid="beda-journal-symptoms-count"/);
  });
});