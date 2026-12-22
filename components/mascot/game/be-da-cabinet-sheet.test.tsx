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
  it("shows populated list with status badges in dev preview", () => {
    const html = render({
      devPreview: { mode: "list", products: MOCK_CABINET_PRODUCTS },
    });
    assert.match(html, /data-testid="beda-cabinet-sheet"/);
    assert.match(html, /data-cabinet-view="list"/);
    assert.match(html, /data-testid="beda-cabinet-list"/);
    assert.match(html, /Tủ mỹ phẩm/);
    assert.match(html, /Đang dùng/);
    assert.match(html, /Hết/);
    assert.match(html, /Ngừng dùng/);
    assert.match(html, /data-testid="beda-cabinet-status-select"/);
  });

  it("shows empty state with add CTA in dev preview", () => {
    const html = render({ devPreview: { mode: "empty" } });
    assert.match(html, /data-cabinet-view="empty"/);
    assert.match(html, /data-testid="beda-cabinet-empty"/);
    assert.match(html, /data-testid="beda-cabinet-add-open"/);
    assert.match(html, /Thêm sản phẩm/);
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

  it("shows add form in dev preview and preserves fields markup", () => {
    const html = render({ devPreview: { mode: "add" } });
    assert.match(html, /data-cabinet-view="add"/);
    assert.match(html, /data-testid="beda-cabinet-add-form"/);
    assert.match(html, /data-testid="beda-cabinet-name"/);
    assert.match(html, /data-testid="beda-cabinet-add-submit"/);
  });

  it("uses overlay z-index and sticky footer like other in-room sheets", () => {
    const css = readFileSync(new URL("./be-da-game.css", import.meta.url), "utf8");
    assert.match(css, /\.beda-cabinet-overlay[\s\S]*z-index:\s*1200/);
    assert.match(css, /\.beda-cabinet-overlay \.beda-cabinet-sheet[\s\S]*border-radius:\s*22px/);
    assert.match(css, /\.beda-cabinet-sheet-body[\s\S]*overflow-y:\s*auto/);
    assert.match(css, /\.beda-cabinet-primary[\s\S]*min-height:\s*48px/);
    assert.match(css, /\.beda-shelf[\s\S]*min-height:\s*44px/);
    assert.match(css, /\.beda-shelf[\s\S]*pointer-events:\s*auto/);
  });
});