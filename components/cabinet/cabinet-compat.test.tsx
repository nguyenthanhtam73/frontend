import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { CabinetCompatEntry } from "@/components/cabinet/cabinet-compat-entry";
import {
  CabinetCompatAiBranch,
  CabinetCompatMatrixResult,
  CabinetCompatPicker,
  type CabinetPair,
} from "@/components/cabinet/cabinet-compat-views";
import type { QuotaState } from "@/components/tools/use-compatibility-quota";
import type { WardrobeProductDTO } from "@/lib/types/wardrobe";
import vi from "../../messages/vi.json";

const product = (id: string, name: string, category = "serum"): WardrobeProductDTO => ({
  id,
  user_id: "u",
  name,
  category,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
});

const RETINOL = product("a", "Serum Retinol 0.3%");
const BHA = product("b", "Toner BHA 2%", "toner");
const PLAIN = product("c", "Kem dưỡng ẩm", "moisturizer");

function render(node: ReactNode) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
      {node}
    </NextIntlClientProvider>,
  );
}

const noop = () => undefined;

const quotaReady = (remaining: number): QuotaState => ({
  status: "ready",
  quota: { tier: "free", limit: 1, used: 1 - remaining, remaining, window_hours: 168, next_available_at: null },
});

function aiBranch(pair: CabinetPair, quotaState: QuotaState, matched = false) {
  return render(
    <CabinetCompatAiBranch
      pair={pair}
      matched={matched}
      quotaState={quotaState}
      exhausted={quotaState.status === "ready" && quotaState.quota.remaining === 0}
      outcome={null}
      busy={false}
      submitting={false}
      onSubmit={noop}
      onRetryQuota={noop}
      onBack={noop}
      onQuickResult={noop}
    />,
  );
}

const submitTag = (html: string) => /<button[^>]*data-testid="cabinet-compat-ai-submit"[^>]*>/.exec(html)![0];

describe("cabinet «2 bottles» entry", () => {
  it("is disabled with a one-line hint below two products", () => {
    for (const products of [[], [RETINOL]]) {
      const html = render(<CabinetCompatEntry products={products} />);
      assert.match(html, /<button[^>]*data-testid="cabinet-compat-open"[^>]*disabled=""/);
      assert.match(html, /Thêm ít nhất 2 sản phẩm vào tủ để kiểm tra/);
    }
  });

  it("opens from two products, with no hint", () => {
    const html = render(<CabinetCompatEntry products={[RETINOL, BHA]} />);
    assert.match(html, /Kiểm tra 2 lọ dùng chung/);
    assert.doesNotMatch(html, /<button[^>]*disabled=""/);
    assert.doesNotMatch(html, /cabinet-compat-need-two/);
  });
});

describe("cabinet «2 bottles» picker", () => {
  it("numbers the two tapped bottles in tap order", () => {
    const html = render(<CabinetCompatPicker products={[RETINOL, BHA, PLAIN]} picks={["b", "a"]} onToggle={noop} />);
    const rows = html.match(/<button[^>]*data-testid="cabinet-compat-row"[^>]*>/g)!;
    assert.equal(rows.length, 3);
    assert.match(rows[0]!, /data-order="2"[^>]*aria-pressed="true"/);
    assert.match(rows[1]!, /data-order="1"[^>]*aria-pressed="true"/);
    assert.match(rows[2]!, /aria-pressed="false"/);
    assert.equal(html.match(/data-testid="cabinet-compat-active"/g)?.length, 2, "only read bottles get a tag");
  });
});

describe("cabinet «2 bottles» answers", () => {
  it("shows the free table card with both matched actives and a quiet AI option", () => {
    const html = render(
      <CabinetCompatMatrixResult pair={[RETINOL, BHA]} a="retinol" b="bha" onBack={noop} onAskAi={noop} />,
    );
    assert.match(html, /data-testid="compatibility-result" data-level="alternate"/);
    assert.match(html, /data-active="retinol"[\s\S]*data-active="bha"/);
    assert.match(html, /data-testid="compatibility-why"/);
    assert.match(html, /data-testid="compatibility-order"/);
    assert.match(html, /Ai cần tránh\?/);
    assert.match(html, /Thời tiết VN &amp; mẹo giảm kích ứng/);
    assert.match(html, /data-severity="avoid"[\s\S]*Không dùng[\s\S]*data-severity="doctor"[\s\S]*Hỏi bác sĩ/);
    assert.equal(html.match(/data-testid="compatibility-weather-tile"/g)?.length, 2);
    assert.match(html, /Kiểm tra chi tiết công thức bằng AI/);
    assert.doesNotMatch(html, /<details[^>]*\sopen|compatibility-quota|hàng rào|Beta/);
  });

  it("offers the AI check with the weekly quota when a bottle does not match", () => {
    const html = aiBranch([RETINOL, PLAIN], quotaReady(1));
    assert.match(html, /Còn 1\/1 lượt tuần này \(Miễn phí\)/);
    assert.match(html, /data-active="unknown"[^>]*>Chưa rõ hoạt chất/);
    assert.match(html, /Kiểm tra 2 lọ bằng AI/);
    assert.doesNotMatch(submitTag(html), /disabled=""/);
    assert.doesNotMatch(html, /compatibility-result|hàng rào|Beta/);
  });

  it("blocks the check once the quota is used up and keeps a way forward", () => {
    const unmatched = aiBranch([RETINOL, PLAIN], quotaReady(0));
    assert.match(submitTag(unmatched), /disabled=""/);
    assert.match(unmatched, /href="[^"]*\/tools\/kiem-tra-dung-chung-my-pham"/);
    assert.match(unmatched, /data-testid="cabinet-compat-back"/);

    const matched = aiBranch([RETINOL, BHA], quotaReady(0), true);
    assert.match(matched, /data-testid="cabinet-compat-quick-result"/);
    assert.doesNotMatch(matched, /href="[^"]*kiem-tra-dung-chung/);
  });
});
