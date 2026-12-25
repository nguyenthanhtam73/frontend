import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";

import { BeDaIntroScreen } from "@/components/mascot/intro/be-da-intro-screen";
import type { BeDaGender, SkinMark } from "@/lib/mascot/model";
import { byTestId, click, installMiniDom, settle } from "@/test/mini-dom";

const MARKS: SkinMark[] = [{ concern: "acne", level: "light" }];

function render(page: number, gender: BeDaGender = "female", locale = "vi") {
  return renderToStaticMarkup(
    <BeDaIntroScreen
      locale={locale}
      marks={MARKS}
      gender={gender}
      page={page}
      onGender={() => {}}
      onPage={() => {}}
      onFinish={() => {}}
    />,
  );
}

/** The markup between one card's test id and the next one. */
function card(html: string, testId: string): string {
  const from = html.indexOf(`data-testid="${testId}"`);
  assert.ok(from >= 0, testId);
  return html.slice(from, html.indexOf("</figure>", from));
}

describe("Bé Da intro, 3 pages", () => {
  it("has «Bỏ qua» on every page and no fourth page", () => {
    for (const [page, id] of ["hello", "care", "home"].entries()) {
      const html = render(page);
      assert.match(html, new RegExp(`data-page="${id}"`));
      assert.match(html, /data-testid="beda-intro-skip"[^>]*>Bỏ qua</);
    }
    assert.match(render(9), /data-page="home"/);
  });

  it("page 1 has the picker, the skin marks, and one full-width «Tiếp» without «Trước»", () => {
    const html = render(0);
    assert.match(html, /Bé Da này sẽ đi cùng bạn nè, nhớ chăm bé thật tốt nha/);
    assert.match(html, /data-testid="beda-gender-female"/);
    assert.match(html, /data-testid="beda-gender-male"/);
    assert.match(html, /skin_marks\/acne_light\.svg/);
    assert.match(html, />Tiếp</);
    assert.match(html, /grid-cols-1/);
    assert.equal(html.includes("Trước"), false);
    assert.equal(html.includes('data-testid="beda-intro-back"'), false);
  });

  it("page 2 compares a glowing Bé Da with a sulking one, in the picked gender", () => {
    const female = render(1);
    const good = card(female, "beda-intro-care-good");
    const miss = card(female, "beda-intro-care-miss");
    assert.match(good, /Chăm đều/);
    assert.match(good, /data-mood="sparkle"/);
    assert.match(good, /glow\/level_5_front\.svg/);
    assert.match(good, /props\/sparkles\.svg/);
    assert.match(miss, /Quên chăm da/);
    assert.match(miss, /data-mood="pouty_arms_crossed"/);
    assert.match(miss, /outfits\/arms_crossed__pajamas\.svg/);
    assert.equal(/props\/(pillow|room_|door|suitcase)/.test(miss), false);

    const male = render(1, "male");
    assert.match(card(male, "beda-intro-care-good"), /hair_boy_short\.svg/);
    assert.match(card(male, "beda-intro-care-good"), /faces\/sparkle_nam\//);
    assert.match(card(male, "beda-intro-care-miss"), /arms_crossed__pajamas_boy\.svg/);
    assert.match(card(male, "beda-intro-care-miss"), /faces\/pouty_arms_crossed_nam\//);

    for (const words of ["các bước chăm da", "ngủ gật", "khoanh tay dỗi", "đội nồi", "xách vali"]) {
      assert.ok(female.includes(words), words);
    }
    assert.match(female, />Trước</);
    assert.match(female, />Tiếp</);
  });

  it("page 3 lists the room, the wardrobe, and the lobby, then «Vào thăm phòng Bé Da»", () => {
    const html = render(2);
    const rows = ["Phòng riêng &amp; nhiệm vụ mỗi ngày", "Tủ đồ đổi trang phục", "Sảnh chung gặp bạn bè"];
    assert.equal(html.match(/<li /g)?.length, 3);
    for (const [index, row] of rows.entries()) {
      assert.ok(html.indexOf(row) > (index ? html.indexOf(rows[index - 1]!) : 0), row);
    }
    assert.match(html, /data-testid="beda-intro-done"[^>]*>Vào thăm phòng Bé Da</);
  });

  it("speaks to «bạn» in plain Vietnamese", () => {
    const text = [0, 1, 2].map((page) => render(page).replace(/<[^>]+>/g, " ")).join(" ");
    assert.equal(/mày|routine/i.test(text), false);
    assert.match(render(2, "female", "en"), /Visit Bé Da&#x27;s room/);
  });

  it("wires «Bỏ qua», «Tiếp», «Trước», and the picker", async () => {
    const host = installMiniDom();
    const calls: string[] = [];
    const root = createRoot(host as unknown as HTMLElement);
    const screen = (page: number) => (
      <BeDaIntroScreen
        locale="vi"
        marks={MARKS}
        gender="female"
        page={page}
        onGender={(gender) => calls.push(`gender:${gender}`)}
        onPage={(next) => calls.push(`page:${next}`)}
        onFinish={() => calls.push("finish")}
      />
    );
    const show = async (page: number, testId: string) => {
      root.render(screen(page));
      await settle(() => byTestId(host, testId) != null);
    };
    try {
      await show(0, "beda-intro-next");
      click(host, "beda-gender-male");
      click(host, "beda-intro-next");
      click(host, "beda-intro-skip");
      await show(1, "beda-intro-back");
      click(host, "beda-intro-back");
      await show(2, "beda-intro-done");
      click(host, "beda-intro-done");
      assert.deepEqual(calls, ["gender:male", "page:1", "finish", "page:0", "finish"]);
    } finally {
      root.unmount();
    }
  });
});
