"use client";

import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";

import { BeDaQuestChest } from "@/components/mascot/game/be-da-quest-chest";
import { BeDaGameView } from "@/components/mascot/game/be-da-game-view";
import { BeDaGameWait } from "@/components/mascot/game/be-da-game-gate";
import { BeDaPixiStage } from "@/components/mascot/game/be-da-pixi-stage";
import { formatGameCoins } from "@/lib/mascot/game/coins";
import { DEFAULT_GAME_LOOK } from "@/lib/mascot/game/look";
import { defaultSnapshot, resolveBeDaView } from "@/lib/mascot/model";
import type { ShellSnapshot } from "@/lib/game/core/types";
import vi from "../../../messages/vi.json";

import "@/components/mascot/game/be-da-game.css";

const client = new QueryClient();
const NO_CLIPS: string[] = [];

/** Local screenshots. The dev layout answers 404 in production. */
function readBlankParams() {
  if (typeof window === "undefined") {
    return { scene: "load", theme: "light" as const, gender: "female" as const };
  }
  const params = new URLSearchParams(window.location.search);
  const who = params.get("gender");
  return {
    scene: params.get("scene") || "load",
    theme: params.get("theme") === "dark" ? ("dark" as const) : ("light" as const),
    gender: who === "nam" || who === "male" ? ("male" as const) : ("female" as const),
  };
}

export function BlankShot() {
  const [scene, setScene] = useState(() => readBlankParams().scene);
  const [theme, setTheme] = useState<"light" | "dark">(() => readBlankParams().theme);
  const [gender, setGender] = useState<"female" | "male">(() => readBlankParams().gender);
  useEffect(() => {
    const next = readBlankParams();
    setScene(next.scene);
    setTheme(next.theme);
    setGender(next.gender);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
    document.body.dataset.gameEmbed = "1";
    return () => {
      delete document.body.dataset.gameEmbed;
    };
  }, [theme]);
  const sky = theme === "dark" ? "night" : "morning";
  return (
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        {scene === "retry" ? <BeDaGameWait initialRetry /> : null}
        {scene === "load" ? <BeDaGameWait /> : null}
        {scene === "draw" ? <ForcedRoom sky={sky} gender={gender} hold /> : null}
        {scene === "room" || scene === "card" ? <ForcedRoom sky={sky} gender={gender} /> : null}
        {scene === "chest" ? <ChestShot sky={sky} gender={gender} /> : null}
        {scene === "chest-reward" ? <ChestRewardShot /> : null}
      </NextIntlClientProvider>
    </QueryClientProvider>
  );
}

function ChestRewardShot() {
  return (
    <div className="beda-game" data-sky="morning" style={{ minHeight: "100dvh", position: "relative" }}>
      <BeDaQuestChest
        locale="vi"
        hearts={3}
        initialPhase="reward"
        preview={{ coins: 8, balance: 1258, item: null }}
        onClaim={() => Promise.resolve()}
        onClose={() => undefined}
      />
    </div>
  );
}

function ChestShot({ sky, gender = "female" }: { sky: "morning" | "night"; gender?: "female" | "male" }) {
  const [open, setOpen] = useState(true);
  const player = resolveBeDaView({
    snapshot: { ...defaultSnapshot(), isDefault: false, mood: "happy", gender },
    missedDays: 0,
    sessionHappy: false,
    locale: "vi",
  });
  return (
    <BeDaGameView
      locale="vi"
      tab="quests"
      sky={sky}
      coinsLabel={formatGameCoins(1250, "vi")}
      coinsValue={1250}
      streakLabel="7"
      soundOn
      quests={[
        { id: "wash", done: true },
        { id: "spf", done: true },
        { id: "wave", done: true },
      ]}
      bubbleKind="done"
      progress={null}
      showPrettyLine={false}
      chestOpen={open}
      chestReady={open}
      friendCount={4}
      selectedFriendId=""
      toast={null}
      wavingId={null}
      look={DEFAULT_GAME_LOOK}
      wornIds={[]}
      hearts={3}
      streakKept
      giftTaken={!open}
      ownedClipIds={NO_CLIPS}
      player={player}
      burst={0}
      homeHref="/check-in"
      onTab={() => undefined}
      onToggleSound={() => undefined}
      onSelectFriend={() => undefined}
      onFriendAction={() => undefined}
      onClaim={() =>
        new Promise((resolve) => {
          window.setTimeout(() => resolve({ coins: 8, balance: 1258, item: null }), 120);
        })
      }
      onChestClose={() => setOpen(false)}
      onLook={() => true}
      plainRoom
    />
  );
}

function ForcedRoom({
  sky,
  gender = "female",
  hold = false,
}: {
  sky: "morning" | "night";
  gender?: "female" | "male";
  hold?: boolean;
}) {
  const [fell, setFell] = useState(false);
  const player = resolveBeDaView({
    snapshot: { ...defaultSnapshot(), isDefault: false, mood: "happy", gender },
    missedDays: 0,
    sessionHappy: false,
    locale: "vi",
  });
  if (hold) {
    return (
      <BeDaGameView
        locale="vi"
        tab="care"
        sky={sky}
        coinsLabel="1.250"
        streakLabel="7"
        soundOn
        quests={[]}
        bubbleKind="washed"
        progress={null}
        showPrettyLine={false}
        chestOpen={false}
        friendCount={4}
        selectedFriendId=""
        toast={null}
        wavingId={null}
        look={DEFAULT_GAME_LOOK}
        wornIds={[]}
        hearts={0}
        streakKept
        giftTaken={false}
        player={player}
        burst={0}
        homeHref="/check-in"
        onTab={() => undefined}
        onToggleSound={() => undefined}
        onSelectFriend={() => undefined}
        onFriendAction={() => undefined}
        onClaim={() => undefined}
        onLook={() => true}
        holdFrame
      />
    );
  }
  if (!fell) {
    const snapshot = (): ShellSnapshot => ({ scene: "room", sky, sprites: [] });
    return (
      <BeDaPixiStage
        scene="room"
        art="shot"
        snapshot={snapshot}
        labels={{ current: null }}
        readyTimeoutMs={200}
        startShell={() => new Promise(() => undefined)}
        onError={() => setFell(true)}
      />
    );
  }
  return (
    <BeDaGameView
      locale="vi"
      tab="care"
      sky={sky}
      coinsLabel="1.250"
      streakLabel="7"
      soundOn
      quests={[]}
      bubbleKind="washed"
      progress={null}
      showPrettyLine={false}
      chestOpen={false}
      friendCount={4}
      selectedFriendId=""
      toast={null}
      wavingId={null}
      look={DEFAULT_GAME_LOOK}
      wornIds={[]}
      hearts={0}
      streakKept
      giftTaken={false}
      player={player}
      burst={0}
      homeHref="/check-in"
      onTab={() => undefined}
      onToggleSound={() => undefined}
      onSelectFriend={() => undefined}
      onFriendAction={() => undefined}
      onClaim={() => undefined}
      onLook={() => true}
      plainRoom
    />
  );
}
