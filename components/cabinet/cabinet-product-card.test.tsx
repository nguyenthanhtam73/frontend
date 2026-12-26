import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";

import { CabinetProductCard } from "@/components/cabinet/cabinet-product-card";
import { CabinetShelfFields } from "@/components/cabinet/cabinet-shelf-fields";
import { CosmeticIcon } from "@/components/cabinet/cosmetic-icon";
import { emptyProductDraft, type ProductDraft } from "@/lib/cabinet/product-form";
import { COSMETIC_KINDS } from "@/lib/cabinet/usage-guide";
import type { WardrobeProductDTO } from "@/lib/types/wardrobe";
import vi from "../../messages/vi.json";

const TODAY = "2026-12-25";

function render(node: React.ReactNode) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
      {node}
    </NextIntlClientProvider>,
  );
}

function card(partial: Partial<WardrobeProductDTO>, cue = false) {
  const product: WardrobeProductDTO = {
    id: "p",
    user_id: "u",
    name: "Kem chống nắng",
    category: "spf",
    created_at: "",
    updated_at: "",
    ...partial,
  };
  return render(
    <CabinetProductCard product={product} today={TODAY} onSetShelfLife={cue ? () => undefined : undefined} />,
  );
}

describe("cabinet product card", () => {
  it("guides use with a suggested time, the step and a default tip", () => {
    const html = card({});
    assert.match(html, /☀️ Sáng<small>\(gợi ý\)<\/small>/);
    assert.match(html, /Bước 5 · Chống nắng/);
    assert.match(html, /Thoa đủ 2 đốt ngón tay/);
    assert.match(html, /data-cosmetic-icon="spf"/);
  });

  it("shows the saved time and tip instead", () => {
    const html = card({ usage_time: "evening", usage_tip: "Mẹo của mình" });
    assert.match(html, /🌙 Tối/);
    assert.doesNotMatch(html, /gợi ý\)/);
    assert.match(html, /Mẹo của mình/);
    assert.doesNotMatch(html, /Thoa đủ 2 đốt ngón tay/);
  });

  it("colours the three countdown states", () => {
    const fresh = card({ opened_at: "2026-11-25", pao_months: 6 });
    assert.match(fresh, /data-status="fresh"/);
    assert.match(fresh, /Ngày khui 25\/11\/2026/);
    assert.match(fresh, /Còn 5 tháng/);
    assert.match(fresh, /role="progressbar"/);

    assert.match(card({ expires_at: "2027-01-06" }), /Sắp hết hạn · Còn 12 ngày/);
    assert.match(card({ opened_at: "2026-06-17", pao_months: 6 }), /Quá hạn mở nắp 8 ngày/);
  });

  it("nudges for a shelf life when only the opened date is known", () => {
    const html = card({ opened_at: "2026-12-15" }, true);
    assert.match(html, /Đã khui 15\/12\/2026 · Đã dùng 10 ngày/);
    assert.match(html, /Đặt hạn sau khi khui/);
    assert.doesNotMatch(html, /role="progressbar"/);
    assert.doesNotMatch(card({ opened_at: "2026-12-15" }), /Đặt hạn sau khi khui/);
  });
});

describe("cabinet shelf fields", () => {
  function fields(patch: Partial<ProductDraft>) {
    const draft = { ...emptyProductDraft(), ...patch };
    return render(<CabinetShelfFields idPrefix="f" draft={draft} onChange={() => undefined} today={TODAY} />);
  }

  it("offers the quick chips and previews the shelf life", () => {
    const html = fields({ openedAt: TODAY, paoMonths: 6 });
    for (const label of ["Hôm nay", "1 tháng trước", "3 tháng trước", "3 tháng", "6 tháng", "12 tháng", "24 tháng"]) {
      assert.ok(html.includes(`>${label}</button>`), label);
    }
    assert.match(html, /data-testid="f-pao-6" aria-pressed="true"/);
    assert.match(html, /Dùng tốt nhất đến 25\/06\/2027 \(còn 6 tháng\)/);
    assert.match(html, /0\/500/);
  });

  it("keeps a month count that has no chip, and hides the preview without a date", () => {
    const html = fields({ paoMonths: 18 });
    assert.match(html, /data-testid="f-pao-18" aria-pressed="true"/);
    assert.doesNotMatch(html, /data-testid="cabinet-shelf-preview"/);
  });
});

describe("cosmetic icons", () => {
  it("draws a different bottle for every kind", () => {
    const art = COSMETIC_KINDS.map((kind) =>
      renderToStaticMarkup(<CosmeticIcon kind={kind} />).replace(/data-cosmetic-icon="[^"]+"/, ""),
    );
    assert.equal(new Set(art).size, COSMETIC_KINDS.length);
  });
});
