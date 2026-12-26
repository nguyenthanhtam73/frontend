import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { NextIntlClientProvider } from "next-intl";
import { createRoot, type Root } from "react-dom/client";

import { SavedProductInsight } from "@/components/cabinet/product-insight-card";
import type { WardrobeProductDTO } from "@/lib/types/wardrobe";
import { byTestId, installMiniDom, settle } from "@/test/mini-dom";
import vi from "../../messages/vi.json";

const PRODUCT: WardrobeProductDTO = {
  id: "p",
  user_id: "u",
  name: "Gel rửa mặt",
  created_at: "",
  updated_at: "",
  insight: {
    what_it_does: "Làm sạch dịu nhẹ.",
    fit: { verdict: "yes", reason: "Công thức dịu." },
    buy: { advice: "nên mua", why: "Đang dùng ổn." },
    disclaimer: "không thay bác sĩ da liễu",
  },
};

type Toggle = (event: { currentTarget: { open: boolean; scrollIntoView: (options: unknown) => void } }) => void;

let root: Root | null = null;

async function mountToggle(reducedMotion: boolean): Promise<Toggle> {
  const host = installMiniDom();
  Object.defineProperty(globalThis, "matchMedia", {
    configurable: true,
    value: (query: string) => ({ matches: reducedMotion && query === "(prefers-reduced-motion: reduce)" }),
  });
  root = createRoot(host as unknown as Element);
  root.render(
    <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
      <SavedProductInsight product={PRODUCT} />
    </NextIntlClientProvider>,
  );
  await settle(() => byTestId(host, "cabinet-product-insight-toggle") != null);
  const toggle = byTestId(host, "cabinet-product-insight-toggle") as { onToggle?: Toggle } | null;
  assert.ok(toggle?.onToggle, "the disclosure listens for toggle");
  return toggle.onToggle;
}

function toggled(onToggle: Toggle, open: boolean): unknown[] {
  const scrolls: unknown[] = [];
  onToggle({ currentTarget: { open, scrollIntoView: (options) => scrolls.push(options) } });
  return scrolls;
}

afterEach(async () => {
  root?.unmount();
  root = null;
  await settle(() => true);
});

describe("saved product insight", () => {
  it("scrolls the opened block into view", async () => {
    const onToggle = await mountToggle(false);
    assert.deepEqual(toggled(onToggle, true), [{ block: "nearest", behavior: "smooth" }]);
  });

  it("jumps without animation when the reader asks for reduced motion", async () => {
    const onToggle = await mountToggle(true);
    assert.deepEqual(toggled(onToggle, true), [{ block: "nearest", behavior: "instant" }]);
  });

  it("leaves the list alone when the block closes", async () => {
    const onToggle = await mountToggle(false);
    assert.deepEqual(toggled(onToggle, false), []);
  });
});
