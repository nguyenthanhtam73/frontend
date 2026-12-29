import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { CompatibilityBottleCard, EMPTY_BOTTLE } from "@/components/tools/compatibility-bottle-card";
import { CompatibilityResultCard } from "@/components/tools/compatibility-result-card";
import { CompatibilityTool } from "@/components/tools/compatibility-tool";
import { toResultCard, type AiAnalysis } from "@/lib/tools/compatibility/ai";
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
    assert.ok(result.safety.kind === "rows");
    for (const section of result.safety.sections) {
      for (const line of [section.title, section.caption, ...section.rows.flatMap((row) => [row.group, ...(row.notes ?? [])])]) {
        if (line) assert.ok(cautions.includes(line), line);
      }
    }

    const comfort = text(element(html, "compatibility-comfort"));
    assert.ok(comfort.startsWith("Thời tiết VN & mẹo giảm kích ứng"));
    assert.ok(Array.isArray(result.weather));
    for (const line of [...result.weather.flatMap((tile) => [tile.title, tile.text]), ...result.tips.map((tip) => tip.text)]) {
      assert.ok(comfort.includes(line), line);
    }

    assert.ok(text(element(html, "compatibility-why")).includes(result.why));
  });

  it("gives each group one row with a severity label, «không dùng» first", () => {
    const rows = element(html, "compatibility-cautions").match(/<li data-testid="compatibility-caution".*?<\/li>/g)!;
    const read = rows.map((row) => [/data-severity="([a-z]+)"/.exec(row)![1], text(row)]);
    assert.deepEqual(read, [
      [
        "avoid",
        "Đang mang thai, cho con bú hoặc chuẩn bị có thai Không dùng Retinol / Adapalene Đang mang thai hoặc cho con bú: hỏi bác sĩ trước khi dùng BHA Không dùng",
      ],
      ["avoid", "Từng dị ứng aspirin hoặc salicylate BHA Không dùng"],
      ["avoid", "Da đang đỏ rát, bong tróc Không dùng"],
      ["avoid", "Chàm hoặc viêm da cơ địa đang bùng phát Không dùng"],
      ["avoid", "Có vết thương hở Không dùng"],
      ["avoid", "Đang dùng thuốc bôi kê toa Không dùng"],
      ["doctor", "Đang điều trị bệnh da liễu Trước khi kết hợp Hỏi bác sĩ"],
    ]);
    assert.ok(rows.every((row) => /<svg/.test(row)));
    assert.ok(text(html).includes(copy.medicalNote));
  });

  it("boxes each group under its own heading, the doctor group last", () => {
    const cautions = element(html, "compatibility-cautions");
    assert.deepEqual(
      [...cautions.matchAll(/data-tone="([a-z]+)"[^>]*><h3[^>]*>([^<]+)<\/h3>/g)].map((match) => [match[1], match[2]]),
      [
        ["avoid", "Theo hoạt chất"],
        ["avoid", "Tạm ngưng"],
        ["doctor", "Hỏi bác sĩ trước"],
      ],
    );
    assert.match(text(cautions), /Tạm ngưng Chưa nên dùng BHA và Retinol \/ Adapalene khi: Da đang đỏ rát/);
  });

  it("splits the weather into two tiles with no heading repeating the section title", () => {
    const weather = element(html, "compatibility-weather");
    assert.equal(weather.match(/data-testid="compatibility-weather-tile"/g)?.length, 2);
    assert.doesNotMatch(weather, /<h3|Thời tiết Việt Nam/);
  });

  it("lists five tips, each with a different icon", () => {
    const tips = element(html, "compatibility-tips").match(/<li.*?<\/li>/g)!;
    assert.equal(tips.length, 5);
    const icons = tips.map((tip) => /class="lucide (lucide-[a-z0-9-]+)/.exec(tip)![1]);
    assert.equal(new Set(icons).size, 5, icons.join());
    assert.ok(!icons.includes("lucide-circle-check"));
  });

  it("uses the English labels", () => {
    const english = text(
      render(
        <CompatibilityResultCard
          title="x"
          result={checkCompatibility("retinol", "bha", "en")}
          copy={compatibilityToolCopy("en")}
        />,
      ),
    );
    assert.match(english, /Pregnant, breastfeeding or planning to be Do not use Retinol \/ Adapalene If pregnant or breastfeeding: ask a doctor before using BHA Do not use/);
    assert.match(english, /Pause for now Hold off on BHA and Retinol \/ Adapalene/);
    assert.match(english, /Check with a doctor first Being treated for a skin condition Before combining these Ask a doctor/);
    assert.doesNotMatch(english, /Vietnam weather(?! &)/);
  });

  it("drops the weather from the heading when there is no weather note", () => {
    const mild = checkCompatibility("niacinamide", "b5", "vi");
    const card = render(<CompatibilityResultCard title="x" result={mild} copy={copy} />);
    assert.ok(text(element(card, "compatibility-comfort")).startsWith(copy.tipsHeading));
    assert.doesNotMatch(card, /compatibility-weather/);
  });
});

describe("compatibility result card for an AI answer", () => {
  const copy = compatibilityToolCopy("vi");
  const analysis: AiAnalysis = {
    item1_name: "Lọ 1",
    item2_name: "Lọ 2",
    detected_actives: { item1: [], item2: [] },
    verdict: "alternate",
    headline: "Chia tối.",
    why: "",
    order_steps: [],
    who_should_avoid: ["Đang mang thai thì không dùng Retinol.", "Da nhạy cảm nên thử trước."],
    vietnam_weather_note: "Trời nóng ẩm nên bôi mỏng; ra nắng nhớ chống nắng.",
    irritation_tips: ["Tăng dần"],
  };
  const card = (value: AiAnalysis) =>
    render(<CompatibilityResultCard title="x" result={toResultCard(value, "vi")} copy={copy} />);

  it("keeps free-text warnings whole and never guesses a severity for them", () => {
    const rows = element(card(analysis), "compatibility-cautions").match(/<li.*?<\/li>/g)!;
    assert.deepEqual(rows.map(text), [
      ...analysis.who_should_avoid,
      "Đang điều trị bệnh da liễu Trước khi kết hợp Hỏi bác sĩ",
    ]);
    for (const row of rows.slice(0, -1)) assert.doesNotMatch(row, /data-severity|Không dùng|Hỏi bác sĩ/);
    const doctor = element(card(analysis), "compatibility-caution-section");
    assert.match(doctor, /data-tone="doctor"/);
    assert.doesNotMatch(doctor, /Da nhạy cảm/);
  });

  it("shows the weather sentence in one tile", () => {
    const weather = element(card(analysis), "compatibility-weather");
    assert.ok(text(weather).includes(analysis.vietnam_weather_note));
    assert.doesNotMatch(weather, /compatibility-weather-tile/);
  });

  it("does not add a second doctor row when the answer already has that line", () => {
    const html = card({ ...analysis, who_should_avoid: ["Hỏi bác sĩ trước khi dùng."] });
    assert.doesNotMatch(element(html, "compatibility-cautions"), /data-severity/);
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
