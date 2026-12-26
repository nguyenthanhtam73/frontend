import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { NextIntlClientProvider } from "next-intl";
import { createRoot } from "react-dom/client";

import { BeDaSpaRoom } from "@/components/mascot/game/be-da-spa-room";
import type { RoomTogether } from "@/components/mascot/game/use-room-shared";
import { DEFAULT_GAME_LOOK } from "@/lib/mascot/game/look";
import { defaultSnapshot, resolveBeDaView } from "@/lib/mascot/model";
import vi from "@/messages/vi.json";
import { byTestId, click, installMiniDom, settle, type MiniNode } from "@/test/mini-dom";

/** The room's camera loop reads layout, which the mini DOM does not have. */
function installRoomDom(phone: boolean): MiniNode {
  const host = installMiniDom();
  const doc = document as unknown as { createElement: (name: string) => object };
  const create = doc.createElement;
  const box = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  doc.createElement = (name) =>
    Object.assign(create(name), {
      append() {},
      closest: () => null,
      getBoundingClientRect: () => box,
      querySelectorAll: () => [],
      classList: { add() {}, remove() {}, toggle() {} },
    });
  Object.assign(globalThis, {
    getComputedStyle: () => ({ getPropertyValue: () => "", paddingRight: "0" }),
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    matchMedia: (query: string) => ({
      matches: query.includes("max-width") && phone,
      addEventListener() {},
      removeEventListener() {},
    }),
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    },
  });
  return host;
}

function mount(phone: boolean, calls: string[]) {
  const host = installRoomDom(phone);
  const root = createRoot(host as unknown as HTMLElement);
  root.render(
    <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
      <BeDaSpaRoom
        locale="vi"
        player={resolveBeDaView({ snapshot: defaultSnapshot(), missedDays: 0, sessionHappy: true, locale: "vi" })}
        look={DEFAULT_GAME_LOOK}
        soundOn
        selectedId=""
        youPose={null}
        hideYouFigure
        room={{ code: "DA7K2M", count: 1, cap: 8, guests: [], notice: null, daysLeft: 6 }}
        onSelect={() => undefined}
        onAction={() => undefined}
        onLeave={() => calls.push("back")}
        onLobby={() => undefined}
        onToggleSound={() => calls.push("sound")}
        together={{ visible: true } as RoomTogether}
        panel={null}
        onPanel={(panel) => calls.push(`panel ${panel}`)}
      />
    </NextIntlClientProvider>,
  );
  return { host, root };
}

const has = (host: MiniNode, testId: string) => byTestId(host, testId) != null;
const SECONDARY = ["beda-streak-board", "beda-open-quest", "beda-open-today", "beda-mute", "beda-zoom", "beda-room-quit"];

describe("friends room HUD", () => {
  const roots: { unmount: () => void }[] = [];
  after(() => {
    for (const root of roots) root.unmount();
  });

  it("keeps a phone to the dock and puts the room extras behind «Thêm»", async () => {
    const calls: string[] = [];
    const { host, root } = mount(true, calls);
    roots.push(root);
    await settle(() => has(host, "beda-room-more"));

    assert.equal(byTestId(host, "beda-room-more")?.["aria-label"], "Thêm");
    for (const id of ["beda-spa-leave", "beda-spa-title", "beda-invite-open"]) assert.ok(has(host, id), id);
    for (const id of ["beda-room-bar", "beda-room-menu", ...SECONDARY]) assert.equal(has(host, id), false, id);

    const openMenu = async () => {
      click(host, "beda-room-more");
      await settle(() => has(host, "beda-room-menu"));
    };
    await openMenu();
    for (const id of SECONDARY) assert.ok(has(host, id), id);
    assert.equal(has(host, "beda-recenter"), false);

    // Sound leaves the menu open so it can be tapped again.
    click(host, "beda-mute");
    await settle();
    assert.ok(has(host, "beda-room-menu"));

    for (const id of ["beda-open-quest", "beda-open-today"]) {
      if (!has(host, "beda-room-menu")) await openMenu();
      click(host, id);
      await settle(() => !has(host, "beda-room-menu"));
      assert.equal(has(host, "beda-room-menu"), false, id);
    }
    assert.deepEqual(calls, ["sound", "panel quest", "panel today"]);

    await openMenu();
    click(host, "beda-room-quit");
    await settle(() => has(host, "beda-room-quit-dialog"));
    assert.ok(has(host, "beda-room-quit-dialog"));
    assert.equal(has(host, "beda-room-menu"), false);

    click(host, "beda-room-more");
    await settle(() => has(host, "beda-room-menu"));
    click(host, "beda-room-more");
    await settle(() => !has(host, "beda-room-menu"));
    assert.equal(has(host, "beda-room-menu"), false);
  });

  it("leaves the wider layout as it was", async () => {
    const { host, root } = mount(false, []);
    roots.push(root);
    await settle(() => has(host, "beda-room-bar"));
    for (const id of ["beda-room-bar", ...SECONDARY]) assert.ok(has(host, id), id);
    assert.equal(has(host, "beda-room-more"), false);
    assert.equal(has(host, "beda-recenter"), false);
    assert.ok(has(host, "beda-spa-leave"));
  });
});
