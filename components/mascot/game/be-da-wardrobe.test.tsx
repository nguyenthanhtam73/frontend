import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";

import { BeDaWardrobe } from "@/components/mascot/game/be-da-wardrobe";
import { DEFAULT_GAME_LOOK } from "@/lib/mascot/game/look";
import { defaultSnapshot, type BeDaGender, type MascotSnapshot } from "@/lib/mascot/model";
import { mascotQueryKey } from "@/lib/mascot/query-key";
import vi from "../../../messages/vi.json";

type Props = Parameters<typeof BeDaWardrobe>[0];

function render(extra: Partial<Props> = {}, data: Partial<MascotSnapshot> = {}, rates?: unknown) {
  const client = new QueryClient();
  const snapshot = { ...defaultSnapshot(), ...data };
  client.setQueryData(mascotQueryKey, snapshot);
  if (rates) client.setQueryData(["mascot", "gift-rates"], rates);
  const props: Props = {
    locale: "vi",
    gender: "female",
    loadout: snapshot.loadout,
    wornIds: [],
    closetAdmin: false,
    wornLook: null,
    equipped: DEFAULT_GAME_LOOK,
    preview: DEFAULT_GAME_LOOK,
    patch: {},
    onTry: () => undefined,
    onWear: () => undefined,
    onClose: () => undefined,
    onOpenShop: () => undefined,
    ...extra,
  };
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        <BeDaWardrobe {...props} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

function card(html: string, testId: string): string {
  const found = html.match(new RegExp(`<(button|div)[^>]*data-testid="${testId}"[\\s\\S]*?</\\1>`));
  assert.ok(found, `missing ${testId}`);
  return found[0];
}

describe("Tủ đồ", () => {
  for (const [gender, expected] of [
    ["male", /\/mascot\/outfits\/outfit_pajamas_boy\.svg/],
    ["female", /\/mascot\/outfits\/outfit_pajamas\.svg/],
  ] as const satisfies readonly (readonly [BeDaGender, RegExp])[]) {
    it(`pictures «Đồ ngủ» for ${gender} Bé Da`, () => {
      const html = card(render({ gender }), "beda-closet-outfit_pajamas");
      assert.match(html, expected);
      assert.match(html, /Đồ ngủ/);
      assert.match(html, /data-testid="beda-wearing-badge"/);
    });
  }

  it("puts Đổi bằng xu and close in the header, above four tabs", () => {
    const html = render();
    const shop = html.indexOf('data-testid="beda-shop-open"');
    const close = html.indexOf('data-testid="beda-wardrobe-close"');
    const tabs = html.indexOf('role="tablist"');
    assert.ok(shop > 0 && shop < close && close < tabs);
    assert.match(html, /<h2>Tủ đồ<\/h2><button[^>]*class="beda-closet-shop"/);
    const labels = [...html.matchAll(/role="tab"[^>]*>([^<]*)</g)].map((match) => match[1]);
    assert.deepEqual(labels, ["Đồ trong tủ", "Phụ kiện", "Bộ sưu tầm", "Hạt giống"]);
    assert.match(html, /class="beda-closet-tab is-active"[^>]*data-testid="beda-closet-tab-mine" aria-selected="true"/);
    assert.equal((html.match(/aria-selected="true"/g) ?? []).length, 1);
    assert.ok(html.indexOf('class="beda-picks"') > tabs, "tabs sit above the grid");
    assert.equal(html.includes("Túi hạt giống"), false);
    assert.equal(render({ onOpenShop: undefined }).includes('data-testid="beda-shop-open"'), false);
  });

  it("opens the seed bag inside the Hạt giống tab", () => {
    const html = render({ initialTab: "seeds" });
    assert.match(html, /data-testid="beda-closet-tab-seeds" aria-selected="true"/);
    assert.match(html, /class="beda-seed-embed" data-testid="beda-seed-bag"/);
    assert.equal(html.includes("beda-seed-shade"), false);
    assert.equal(html.includes('data-testid="beda-wear"'), false);
  });

  it("marks what is being tried apart from what she has on", () => {
    const same = render();
    assert.match(same, /data-testid="beda-wear" disabled="">Đang mặc</);

    const trying = render({ closetAdmin: true, preview: { ...DEFAULT_GAME_LOOK, outfit: "outfit_ao_thu" } });
    assert.match(trying, /data-testid="beda-wear">Mặc bộ này</);
    const worn = card(trying, "beda-closet-outfit_pajamas");
    assert.match(worn, /aria-pressed="false"/);
    assert.match(worn, /Đang mặc/);
    const tried = card(trying, "beda-closet-outfit_ao_thu");
    assert.match(tried, /aria-pressed="true"/);
    assert.equal(tried.includes("Đang mặc"), false);

    const gear = render({ patch: { hat: "ngoctrai_01" } });
    assert.match(gear, /data-testid="beda-wear">Mặc bộ này</);
  });

  it("shows a rarity only for a piece the gift box rates name", () => {
    const owned = [
      { id: "top_la_non", name: "Áo Lá Non", layer: "top", previewOnly: false },
      { id: "acc_tui_la_biec", name: "Túi Lá Biếc", layer: "bag", previewOnly: false },
    ];
    const rates = [{ prizes: [{ rarity: "hiem", rarityName: "Hiếm", items: [{ id: "acc_tui_la_biec" }] }] }];
    const html = render({ initialTab: "sets" }, { ownedItems: owned }, rates);
    assert.match(card(html, "beda-gift-wear-acc_tui_la_biec"), /data-rarity="hiem">Hiếm</);
    assert.equal(card(html, "beda-gift-wear-top_la_non").includes("beda-rarity-badge"), false);
  });

  it("says so when a tab has nothing yet", () => {
    const html = render({ initialTab: "sets", gender: "male" });
    assert.match(html, /data-testid="beda-closet-empty">Chưa có bộ sưu tầm nào/);
  });
});
