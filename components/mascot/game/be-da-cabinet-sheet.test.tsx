import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, it } from "node:test";

import { BeDaCabinetSheet } from "@/components/mascot/game/be-da-cabinet-sheet";
import { MOCK_CABINET_PRODUCTS } from "@/lib/mascot/game/beda-cabinet";
import vi from "../../../messages/vi.json";

function render(extra: Partial<Parameters<typeof BeDaCabinetSheet>[0]> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const props: Parameters<typeof BeDaCabinetSheet>[0] = {
    open: true,
    onClose: () => undefined,
    ...extra,
  };
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        <BeDaCabinetSheet {...props} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe("BeDa cabinet sheet", () => {
  it("shows populated list with real product fields in dev preview", () => {
    const html = render({
      devPreview: { mode: "list", products: MOCK_CABINET_PRODUCTS },
    });
    assert.match(html, /data-testid="beda-cabinet-sheet"/);
    assert.match(html, /data-cabinet-view="list"/);
    assert.match(html, /data-testid="beda-cabinet-list"/);
    assert.match(html, /Sữa rửa mặt gel dịu/);
    assert.match(html, /Serum dịu/);
    assert.match(html, /data-testid="beda-cabinet-delete"/);
    assert.match(html, /data-testid="cabinet-compat-open"/);
    assert.match(html, /Kiểm tra 2 lọ dùng chung/);
    assert.equal(html.includes("data-testid=\"beda-cabinet-status-select\""), false);
    assert.equal(html.includes("usage_status"), false);
  });

  it("shows empty state with add CTA in dev preview", () => {
    const html = render({ devPreview: { mode: "empty" } });
    assert.match(html, /data-cabinet-view="empty"/);
    assert.match(html, /data-testid="beda-cabinet-empty"/);
    assert.match(html, /data-testid="beda-cabinet-add-open"/);
    assert.match(html, /Thêm sản phẩm/);
    assert.match(html, /<button[^>]*data-testid="cabinet-compat-open"[^>]*disabled=""/);
    assert.equal(html.includes("data-testid=\"beda-cabinet-load-error\""), false);
  });

  it("shows load error with retry and not empty cabinet", () => {
    const html = render({ devPreview: { mode: "load_error" } });
    assert.match(html, /data-cabinet-view="error"/);
    assert.match(html, /data-testid="beda-cabinet-load-error"/);
    assert.match(html, /data-testid="beda-cabinet-retry-load"/);
    assert.match(html, /Thử lại/);
    assert.equal(html.includes("data-testid=\"beda-cabinet-empty\""), false);
  });

  it("shows add form without required brand marker", () => {
    const html = render({ devPreview: { mode: "add" } });
    assert.match(html, /data-cabinet-view="add"/);
    assert.match(html, /data-testid="beda-cabinet-add-form"/);
    assert.match(html, /data-testid="beda-cabinet-brand"/);
    assert.equal((html.match(/text-destructive"> \*/g) ?? []).length, 1, "only product name is required");
    assert.match(html, /data-testid="beda-cabinet-add-submit"/);
    const disabled = html.match(/data-testid="beda-cabinet-add-submit"[^>]*disabled/);
    assert.ok(disabled, "empty name keeps submit disabled until user types");
  });

  it("uses overlay z-index, contrast tokens, and transparent shelf hit target", () => {
    const css = readFileSync(new URL("./be-da-game.css", import.meta.url), "utf8");
    assert.match(css, /\.beda-cabinet-overlay[\s\S]*z-index:\s*var\(--beda-room-overlay-z,\s*1200\)/);
    assert.match(css, /\.beda-cabinet-primary[\s\S]*#f6b8c8[\s\S]*#5c2f3e/);
    assert.match(css, /\.beda-shelf[\s\S]*top:\s*22%/);
    assert.match(css, /\.beda-shelf[\s\S]*background:\s*transparent/);
    assert.match(css, /\.beda-shelf[\s\S]*min-height:\s*44px|\.beda-shelf[\s\S]*height:\s*44px/);
    assert.match(css, /\.beda-shelf-plank[\s\S]*height:\s*10px/);
    assert.match(css, /\.beda-cabinet-sheet-foot[\s\S]*safe-area-inset-bottom/);
    assert.match(css, /\.beda-cabinet-overlay \.beda-cabinet-sheet\.beda-sheet[\s\S]*height:\s*var\(--beda-room-sheet-frame\)/);
  });
});