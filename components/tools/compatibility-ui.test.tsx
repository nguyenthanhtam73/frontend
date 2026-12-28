import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { CompatibilityBottleCard, EMPTY_BOTTLE } from "@/components/tools/compatibility-bottle-card";
import { CompatibilityResultCard } from "@/components/tools/compatibility-result-card";
import { CompatibilityTool } from "@/components/tools/compatibility-tool";
import { compatibilityAiCopy } from "@/lib/tools/compatibility/ai-copy";
import { compatibilityToolCopy } from "@/lib/tools/compatibility/copy";
import { INGREDIENT_IDS, checkCompatibility } from "@/lib/tools/compatibility/engine";

function render(node: ReactNode) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={{}} timeZone="Asia/Ho_Chi_Minh">
      {node}
    </NextIntlClientProvider>,
  );
}

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

/** The markup of one element up to its matching close tag. */
function element(html: string, testId: string): string {
  const at = html.indexOf(`data-testid="${testId}"`);
  assert.ok(at >= 0, testId);
  const start = html.lastIndexOf("<", at);
  const name = /^<([a-z]+)/.exec(html.slice(start))![1]!;
  const tags = new RegExp(`<${name}[\\s>]|</${name}>`, "g");
  tags.lastIndex = start;
  let depth = 0;
  for (let match = tags.exec(html); match; match = tags.exec(html)) {
    depth += match[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return html.slice(start, tags.lastIndex);
  }
  assert.fail(`unclosed ${testId}`);
}

describe("compatibility picker screen", () => {
  const html = render(<CompatibilityTool locale="vi" />);

  it("has two one-line tabs with a tiny badge each", () => {
    assert.equal(text(element(html, "compat-tab-actives")), "Chọn hoạt chất Miễn phí");
    assert.equal(text(element(html, "compat-tab-ai")), "Chụp / gõ 2 lọ AI · 1/tuần");
  });

  it("shows four quick pairs, two columns on phones and four from sm", () => {
    const quick = element(html, "quick-pairs");
    assert.match(quick, /class="grid grid-cols-2 gap-2 sm:grid-cols-4"/);
    assert.equal(quick.match(/<button/g)?.length, 4);
    assert.equal(text(quick), "Retinol + BHA Vit C + Niacinamide AHA + BHA Retinol + Vit C");
  });

  it("starts with two empty slots and no hint or instruction box", () => {
    assert.equal(text(element(html, "slot-a")), "Chọn lọ 1");
    assert.equal(text(element(html, "slot-b")), "Chọn lọ 2");
    assert.doesNotMatch(html, /Đang chọn|Chọn đủ 2 món|border-dashed border-border px-4 py-6/);
  });

  it("keeps each of the ten cards to a name and a tag", () => {
    const cards = INGREDIENT_IDS.map((id) => element(html, `ingredient-${id}`));
    assert.equal(cards.length, 10);
    assert.equal(text(cards[0]!), "BHA Trị mụn");
    assert.equal(text(cards[9]!), "Chống nắng Ban ngày");
    assert.ok(cards.every((card) => /<svg/.test(card)));
    assert.doesNotMatch(html, /Salicylic|Glycolic|L-AA|Chuỗi axit amin|Nhóm Retinoid/);
  });
});

describe("compatibility result card", () => {
  const result = checkCompatibility("retinol", "bha", "vi");
  const copy = compatibilityToolCopy("vi");
  const html = render(<CompatibilityResultCard title="BHA + Retinol" result={result} copy={copy} />);

  it("shows the verdict, a two-line reason and sun or moon step chips", () => {
    assert.match(element(html, "compatibility-verdict"), /Dùng cách ngày/);
    const reason = element(html, "compatibility-reason");
    assert.match(reason, /line-clamp-2/);
    assert.equal(text(reason), result.summary);
    const order = element(html, "compatibility-order");
    assert.equal(order.match(/data-time="pm"/g)?.length, 3);
    assert.equal(order.match(/data-time="am"/g)?.length, 1);
    assert.match(text(order), /Tối 1 Rửa mặt BHA Kem ẩm Tối 2 Rửa mặt Retinol Kem ẩm/);
  });

  it("closes both accordions but keeps every line in the DOM", () => {
    assert.equal(html.match(/<details/g)?.length, 3);
    assert.doesNotMatch(html, /<details[^>]*\sopen/);

    const cautions = text(element(html, "compatibility-cautions"));
    assert.ok(cautions.startsWith("Ai cần tránh?"));
    for (const line of [...result.cautions, result.doctorNote]) assert.ok(cautions.includes(line), line);

    const comfort = text(element(html, "compatibility-comfort"));
    assert.ok(comfort.startsWith("Thời tiết VN & mẹo giảm kích ứng"));
    for (const line of [result.weather!, ...result.tips]) assert.ok(comfort.includes(line), line);

    assert.ok(text(element(html, "compatibility-why")).includes(result.why));
  });

  it("drops the weather from the heading when there is no weather note", () => {
    const mild = checkCompatibility("niacinamide", "b5", "vi");
    const card = render(<CompatibilityResultCard title="x" result={mild} copy={copy} />);
    assert.ok(text(element(card, "compatibility-comfort")).startsWith(copy.tipsHeading));
    assert.doesNotMatch(card, /compatibility-weather/);
  });
});

describe("compatibility bottle card", () => {
  it("takes one line of text and one compact photo button", () => {
    const html = render(<CompatibilityBottleCard number={1} bottle={EMPTY_BOTTLE} copy={compatibilityAiCopy("vi")} />);
    const input = element(html.replace(/<input([^>]*)\/>/g, "<input$1></input>"), "bottle-1-text");
    assert.match(input, /type="text"/);
    assert.match(input, /maxLength="120"/);
    assert.match(input, /placeholder="Tên sản phẩm hoặc hoạt chất\.\.\."/);
    assert.doesNotMatch(html, /<textarea/);
    assert.match(text(html), /0\/120 .*Chụp \/ chọn ảnh/);
  });
});
