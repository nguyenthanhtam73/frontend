import assert from "node:assert/strict";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { describe, it } from "node:test";

import { BeDaSpaRoom } from "@/components/mascot/game/be-da-spa-room";
import { RoomTreePreview } from "@/components/mascot/game/be-da-room-tree";
import type { RoomTreePanel } from "@/components/mascot/game/use-room-tree";
import { DEFAULT_GAME_LOOK } from "@/lib/mascot/game/look";
import { treeFrame, treeMotionMs, treePlantLayers, type RoomTree, type TreeMotion } from "@/lib/mascot/game/room-tree";
import { sampleSpaGuests } from "@/lib/mascot/game/spa-room";
import { defaultSnapshot, resolveBeDaView } from "@/lib/mascot/model";
import { installMiniDom, settle, type MiniNode } from "@/test/mini-dom";
import vi from "../../../messages/vi.json";

function app(node: ReactNode, client = new QueryClient()) {
  return (
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        {node}
      </NextIntlClientProvider>
    </QueryClientProvider>
  );
}

function render(node: ReactNode) {
  return renderToStaticMarkup(app(node));
}

function tree(extra: Partial<RoomTree> = {}): RoomTree {
  return {
    stage: 1,
    stageName: "Hạt giống",
    treeType: "leaf",
    treeName: "Cây lá xanh",
    rarity: "common",
    imageKey: "leaf",
    waters: 0,
    required: 3,
    watered: [],
    progress: 0,
    canWater: true,
    reason: null,
    bloomed: false,
    rewards: [
      { stage: 2, name: "Mầm non", coins: 20, itemId: "", itemName: "", previewOnly: false },
      { stage: 4, name: "Cây nhỏ có nụ", coins: 50, itemId: "tree_sticker_la_xanh", itemName: "Nhãn dán lá xanh", previewOnly: true },
      { stage: 7, name: "Cây hoa rực rỡ", coins: 150, itemId: "tree_clip_la_xanh", itemName: "Kẹp tóc lá xanh", previewOnly: false },
    ],
    myRewards: [],
    balance: 20,
    already: false,
    leveled: false,
    justGranted: [],
    unseenRewards: [],
    canDraw: false,
    myShard: null,
    draws: [],
    ...extra,
  };
}

function panel(extra: Partial<RoomTreePanel> = {}, body: Partial<RoomTree> = {}): RoomTreePanel {
  return {
    visible: true,
    tree: tree(body),
    before: null,
    watering: false,
    motion: null,
    level: false,
    toastName: null,
    popup: null,
    animMs: null,
    reduced: true,
    onWater: () => undefined,
    onRefresh: () => undefined,
    onTakeGift: () => undefined,
    onMotionEnd: () => undefined,
    ...extra,
  };
}

describe("room tree card", () => {
  it("keeps a short line under the tree and opens the seven stages on demand", () => {
    const closed = render(<RoomTreePreview panel={panel()} locale="vi" daysLeft={6} />);
    assert.match(closed, /💧 0\/3 đã tưới/);
    assert.match(closed, /nở sau ~6 ngày/);
    assert.match(closed, /data-testid="beda-tree-open"/);
    assert.match(closed, /data-open="0"/);
    assert.equal(closed.includes("data-testid=\"beda-tree-water\""), false);
    assert.match(closed, /layer_plant_1\.svg/);
    assert.match(closed, /layer_pot_soil\.svg/);
    assert.equal(closed.includes("AI không tưới"), false);
    assert.equal(closed.includes("data-testid=\"beda-tree-rail\""), false);
    assert.equal(closed.includes("Trồng hạt mới"), false);
    assert.equal(closed.includes("tưới đủ mỗi ngày để kịp nở"), false);

    const bloom = render(
      <RoomTreePreview
        panel={panel({}, { stage: 7, stageName: "Cây hoa rực rỡ", bloomed: true, canWater: false, reason: "bloomed", waters: 0 })}
        locale="vi"
      />,
    );
    assert.match(bloom, /data-testid="beda-tree-open"/);
    assert.equal(bloom.includes("data-testid=\"beda-tree-status\""), false);
    assert.equal(bloom.includes("Đã tưới"), false);
    assert.equal(bloom.includes("nở sau"), false);
    assert.equal(bloom.includes("beda-tree-water"), false);

    const open = render(<RoomTreePreview panel={panel()} locale="vi" startOpen />);
    assert.match(open, /data-testid="beda-tree-sheet"/);
    assert.match(open, />Tưới cây</);
    assert.match(open, /data-open="1"/);
    assert.match(open, /Hạt giống/);
    assert.match(open, /Mầm non/);
    assert.match(open, /Cây con/);
    assert.match(open, /Cây nhỏ có nụ/);
    assert.match(open, /Nụ hồng hé nở/);
    assert.match(open, /Hoa nở/);
    assert.match(open, /Cây hoa rực rỡ/);
    assert.equal(open.includes("AI không tưới"), false);
  });

  it("says the bloom will miss the room in one late phrase", () => {
    const html = render(
      <RoomTreePreview
        panel={panel({}, { stage: 3, stageName: "Cây con", waters: 1, required: 2 })}
        locale="vi"
        daysLeft={2}
      />,
    );
    assert.match(html, /💧 1\/2 đã tưới/);
    assert.match(html, /data-testid="beda-tree-late"/);
    assert.match(html, /tưới đủ mỗi ngày để kịp nở/);
    assert.equal(html.includes("nở sau"), false);
    assert.equal((html.match(/data-testid="beda-tree-status"/g) ?? []).length, 1);
  });

  it("locks watering behind a skin check", () => {
    const html = render(
      <RoomTreePreview panel={panel({}, { canWater: false, reason: "needs_skin_check" })} locale="vi" startOpen />,
    );
    assert.match(html, /data-testid="beda-tree-skin"/);
    assert.match(html, /Soi da để tưới cây/);
    assert.equal(html.includes("/check-in"), false);
    assert.match(html, /<button type="button" class="beda-tree-water is-lock" data-testid="beda-tree-skin"/);
    assert.equal(html.includes("data-testid=\"beda-tree-water\""), false);
  });

  it("shows who watered and the done state", () => {
    const html = render(
      <RoomTreePreview
        panel={panel(
          {},
          {
            stage: 3,
            stageName: "Cây con",
            waters: 3,
            required: 3,
            watered: ["Mây Hồng", "Trà Sữa", "Bạn"],
            progress: 1,
            canWater: false,
            reason: "already_watered",
            balance: 50,
          },
        )}
        locale="vi"
        startOpen
      />,
    );
    assert.match(html, /Đã tưới 3\/3 hôm nay/);
    assert.match(html, /data-testid="beda-tree-sheet-shade"/);
    assert.match(html, /Bạn đã tưới hôm nay/);
    assert.match(html, /data-testid="beda-tree-coins"/);
    assert.match(html, />50</);
  });

  it("opens the level gift and the bloom gift without a new seed", () => {
    const level = render(
      <RoomTreePreview
        panel={panel(
          {
            popup: [
              { stage: 4, name: "Cây nhỏ có nụ", coins: 50, itemId: "tree_sticker_la_xanh", itemName: "Nhãn dán lá xanh", previewOnly: true },
            ],
          },
          { stage: 4, stageName: "Cây nhỏ có nụ", balance: 100 },
        )}
        locale="vi"
      />,
    );
    assert.match(level, /Cây lên bậc 4!/);
    assert.match(level, /Cây nhỏ đã có nụ rồi/);
    assert.match(level, /Cảm ơn cả phòng đã tưới đủ hôm nay/);
    assert.match(level, /\+50 xu/);
    assert.match(level, /Nhãn dán lá xanh/);
    assert.match(level, /Nhận quà/);
    assert.equal(level.includes("Cả "), false);
    assert.equal(level.includes("Trồng hạt mới"), false);

    const paid = render(
      <RoomTreePreview
        panel={panel(
          {
            popup: [
              { stage: 4, name: "Cây nhỏ có nụ", coins: 50, itemId: "tree_sticker_la_xanh", itemName: "Nhãn dán lá xanh", previewOnly: true, rewardedCount: 4 },
            ],
          },
          { stage: 4, stageName: "Cây nhỏ có nụ", balance: 100 },
        )}
        locale="vi"
      />,
    );
    assert.match(paid, /Cả 4 bạn trong phòng đều nhận/);

    const bloom = render(
      <RoomTreePreview
        panel={panel(
          {
            popup: [
              { stage: 7, name: "Cây hoa rực rỡ", coins: 150, itemId: "tree_clip_la_xanh", itemName: "Kẹp tóc lá xanh", previewOnly: false },
            ],
          },
          { stage: 7, stageName: "Cây hoa rực rỡ", bloomed: true, canWater: false, reason: "bloomed", balance: 420 },
        )}
        locale="vi"
      />,
    );
    assert.match(bloom, /Cây nở rộ rồi!/);
    assert.match(bloom, /\+150 xu/);
    assert.match(bloom, /Kẹp tóc lá xanh/);
    assert.match(bloom, /Shop không bán/);
    assert.match(bloom, /data-bloom="1"/);
    assert.equal(bloom.includes("Trồng hạt mới"), false);
    assert.equal(bloom.includes("Anh đào"), false);
  });

  it("shows a friend's watering line", () => {
    const html = render(
      <RoomTreePreview
        panel={panel({
          motion: "other",
          toastName: "Mây Hồng",
          animMs: 400,
          before: tree({ waters: 1, watered: ["Lan"] }),
        }, { stage: 3, stageName: "Cây con", waters: 2, required: 3, watered: ["Lan", "Mây Hồng"], progress: 0.67 })}
        locale="vi"
      />,
    );
    assert.match(html, /Mây Hồng vừa tưới/);
    assert.match(html, /data-testid="beda-tree-toast"/);
    assert.equal(html.includes('class="beda-tree-can"'), false);
  });

  it("keeps the status pill mounted but hidden while the sheet is open", () => {
    const open = render(<RoomTreePreview panel={panel()} locale="vi" daysLeft={6} startOpen />);
    assert.match(open, /data-testid="beda-tree-sheet"/);
    assert.match(open, /data-testid="beda-tree-status"/);
    assert.match(open, /data-hidden="1"/);
    assert.match(open, /data-open="1"/);
  });

  it("survives tea-table open when reward lists were omitted from the tree payload", () => {
    const sparse = tree({
      justGranted: undefined as unknown as [],
      unseenRewards: undefined as unknown as [],
      rewards: undefined as unknown as [],
      myRewards: undefined as unknown as [],
    });
    const open = render(
      <RoomTreePreview panel={panel({}, sparse)} locale="vi" startOpen />,
    );
    assert.match(open, /data-testid="beda-tree-sheet"/);
    assert.match(open, />Tưới cây</);

    const bloom = render(
      <RoomTreePreview
        panel={panel(
          {},
          {
            stage: 7,
            stageName: "Cây hoa rực rỡ",
            bloomed: true,
            canWater: false,
            reason: "bloomed",
            justGranted: undefined as unknown as [],
            unseenRewards: undefined as unknown as [],
          },
        )}
        locale="vi"
      />,
    );
    assert.match(bloom, /data-testid="beda-tree-open"/);
    assert.equal(bloom.includes("data-testid=\"beda-gift-box\""), false);
  });

  it("stays out of the room when the gate hides it", () => {
    const html = render(
      <BeDaSpaRoom
        locale="vi"
        player={resolveBeDaView({
          snapshot: { ...defaultSnapshot(), isDefault: false, mood: "happy" },
          missedDays: 0,
          sessionHappy: true,
          locale: "vi",
        })}
        look={DEFAULT_GAME_LOOK}
        soundOn={false}
        selectedId=""
        youPose={null}
        room={{ code: "DA7K2M", count: 2, cap: 8, guests: sampleSpaGuests(new Set()), notice: null, daysLeft: 6 }}
        onSelect={() => undefined}
        onAction={() => undefined}
        onLeave={() => undefined}
        onLobby={() => undefined}
        onToggleSound={() => undefined}
        tree={panel({ visible: false, tree: null })}
      />,
    );
    assert.equal(html.includes("data-testid=\"beda-tree-card\""), false);
    assert.match(html, /data-testid="beda-spa"/);
  });
});

type LevelKind = "self" | "friend" | "grow";

const MOTION: Record<LevelKind, TreeMotion> = { self: "water", friend: "other", grow: "grow" };

function levelPanel(kind: LevelKind, ms: number, light = false): RoomTreePanel {
  return panel(
    {
      motion: MOTION[kind],
      level: true,
      toastName: kind === "friend" ? "Mây Hồng" : null,
      animMs: ms,
      reduced: light,
      before: tree({ stage: 3, stageName: "Cây con", waters: 2 }),
    },
    { stage: 4, stageName: "Cây nhỏ có nụ", waters: 3, canWater: false, reason: "already_watered" },
  );
}

const restPanel = panel({}, { stage: 4, stageName: "Cây nhỏ có nụ", waters: 3, canWater: false, reason: "already_watered" });

/** Stage and opacity of every tree drawing in the pot, in paint order. */
function plantsIn(value: RoomTreePanel): [number, number][] {
  const html = render(<RoomTreePreview panel={value} locale="vi" />);
  const found = html.matchAll(/<img class="beda-tree-plant[^"]*"[^>]*?layer_plant_(\d)\.svg[^>]*?style="opacity:([\d.e-]+)/g);
  return [...found].map((match) => [Number(match[1]), Number(match[2])]);
}

/** How much of the pot the stacked drawings cover. */
function coverage(plants: [number, number][]): number {
  return 1 - plants.reduce((clear, [, opacity]) => clear * (1 - opacity), 1);
}

function visible(plants: [number, number][]): number[] {
  return plants.filter(([, opacity]) => opacity > 0).map(([stage]) => stage);
}

describe("room tree level-up cross-fade", () => {
  it("swaps the tree without emptying the pot when you water", () => {
    for (const ms of [0, 2600, 3600]) {
      assert.deepEqual(plantsIn(levelPanel("self", ms)), [[3, 1], [4, 0]]);
    }
    const mid = plantsIn(levelPanel("self", 4200));
    assert.deepEqual(visible(mid), [3, 4]);
    assert.ok(mid[0]![1] < 0.5 && mid[1]![1] > 0.5);
    for (const ms of [4500, 4600, 4800, 5000, 5200, 5300, 5600]) {
      assert.deepEqual(plantsIn(levelPanel("self", ms)), [[4, 1]], `self at ${ms}ms`);
    }
    assert.deepEqual(plantsIn(restPanel), [[4, 1]]);
  });

  it("swaps the tree without emptying the pot when a friend waters", () => {
    for (const ms of [0, 1700, 1900]) {
      assert.deepEqual(plantsIn(levelPanel("friend", ms)), [[3, 1], [4, 0]]);
    }
    const mid = plantsIn(levelPanel("friend", 2400));
    assert.deepEqual(visible(mid), [3, 4]);
    for (const ms of [2900, 3200, 3900, 4000]) {
      assert.deepEqual(plantsIn(levelPanel("friend", ms)), [[4, 1]], `friend at ${ms}ms`);
    }
  });

  it("keeps a tree in the pot on every frame and never goes back to the old one", () => {
    for (const light of [false, true]) {
      for (const kind of ["self", "friend", "grow"] as const) {
        const length = treeMotionMs(MOTION[kind], true, light);
        let swapped = false;
        for (let ms = 0; ms <= length; ms += 20) {
          const plants = plantsIn(levelPanel(kind, ms, light));
          const where = `${kind}${light ? " light" : ""} at ${ms}ms`;
          assert.ok(coverage(plants) >= 0.65, `${where}: ${JSON.stringify(plants)}`);
          if (swapped) assert.deepEqual(plants, [[4, 1]], where);
          swapped ||= plants.length === 1 && plants[0]![0] === 4;
        }
        assert.equal(swapped, true, `${kind}${light ? " light" : ""} never settled on the new tree`);
      }
    }
  });

  it("does not fade the tree out when the snapshot already has the new stage", () => {
    for (const ms of [1800, 2700, 4000]) {
      const layers = treePlantLayers(treeFrame(ms, "other", true, false), 4, 4);
      assert.deepEqual(layers.map((layer) => [layer.stage, layer.opacity]), [[4, 1]]);
    }
  });

  it("keeps the new drawing mounted from the cross-fade to the end of the motion", async () => {
    Object.defineProperty(globalThis, "ResizeObserver", {
      configurable: true,
      value: class {
        observe() {}
        disconnect() {}
      },
    });
    const host = installMiniDom();
    const root = createRoot(host as unknown as HTMLElement);
    const client = new QueryClient();
    const drawings = (node: MiniNode): { node: MiniNode; src: string }[] => {
      const key = Object.keys(node).find((name) => name.startsWith("__reactProps$"));
      const src = key ? (node[key] as { src?: string }).src : undefined;
      const own = src?.includes("layer_plant_") ? [{ node, src }] : [];
      return [...own, ...node.childNodes.flatMap(drawings)];
    };
    const show = async (value: RoomTreePanel, count: number) => {
      root.render(app(<RoomTreePreview panel={value} locale="vi" />, client));
      await settle(() => drawings(host).length === count);
      return drawings(host);
    };

    const fading = await show(levelPanel("self", 4200), 2);
    const incoming = fading[1]!.node;
    assert.match(fading[1]!.src, /layer_plant_4/);
    for (const value of [levelPanel("self", 5200), restPanel]) {
      const settled = await show(value, 1);
      assert.equal(settled.length, 1);
      assert.equal(settled[0]!.node, incoming);
    }
    root.unmount();
  });
});
