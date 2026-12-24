"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";

import { BeDaGameView } from "@/components/mascot/game/be-da-game-view";
import { DEFAULT_GAME_LOOK, type GamePose } from "@/lib/mascot/game/look";
import type { LobbyCount } from "@/lib/mascot/game/lobby-live";
import { LOBBY_PLAYER_SPOT } from "@/lib/mascot/game/lobby";
import { defaultSnapshot, resolveBeDaView } from "@/lib/mascot/model";
import vi from "../../../messages/vi.json";
import "@/components/mascot/game/be-da-game.css";

const client = new QueryClient();
const NO_CLIPS: readonly string[] = [];

const MOCK_HALLS: LobbyCount[] = [
  { lobby: 1, count: 12, cap: 28, label: "Sảnh 1 · 12/28", has_friend: false },
  { lobby: 3, count: 8, cap: 28, label: "Sảnh 3 · 8/28", has_friend: true },
  { lobby: 5, count: 28, cap: 28, label: "Sảnh 5 · 28/28", has_friend: false },
];

function shotSearchParams(): URLSearchParams {
  if (typeof window === "undefined") return new URLSearchParams();
  return new URLSearchParams(window.location.search);
}

function shotYouFromUrl(): {
  x: number;
  y: number;
  facing: "right";
  pose: GamePose | null;
  nickname: string;
} {
  const params = shotSearchParams();
  const youX = Number(params.get("youX"));
  const youY = Number(params.get("youY"));
  return {
    x: Number.isFinite(youX) ? youX : LOBBY_PLAYER_SPOT.x,
    y: Number.isFinite(youY) ? youY : LOBBY_PLAYER_SPOT.y,
    facing: "right",
    pose: null,
    nickname: "Mày",
  };
}

export function LobbyShot() {
  const [open, setOpen] = useState(false);
  const [picker, setPicker] = useState(false);
  const [tab, setTab] = useState<"lobby" | "care" | "wardrobe" | "quests">("lobby");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [width, setWidth] = useState<number | null>(() => {
    const w = shotSearchParams().get("w");
    return w ? Number(w) : null;
  });
  const [height, setHeight] = useState<number | null>(() => {
    const h = shotSearchParams().get("h");
    return h ? Number(h) : null;
  });
  const [friendId, setFriendId] = useState("");
  const [you] = useState(shotYouFromUrl);
  useEffect(() => {
    const params = shotSearchParams();
    setOpen(params.get("open") === "1");
    setPicker(params.get("picker") === "1");
    const asked = params.get("tab");
    if (asked === "care" || asked === "wardrobe" || asked === "quests" || asked === "lobby") setTab(asked);
    else if (params.get("card") === "1") setTab("care");
    const friend = params.get("friend");
    if (friend === "1") {
      setFriendId("keo-deo");
      setTab("lobby");
    } else if (friend) {
      setFriendId(friend);
      setTab("lobby");
    }
    setTheme(params.get("theme") === "dark" ? "dark" : "light");
    const w = params.get("w");
    const h = params.get("h");
    if (w) setWidth(Number(w));
    if (h) setHeight(Number(h));
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
  }, [theme]);
  useLayoutEffect(() => {
    if (width == null && height == null) return;
    const shell = document.querySelector<HTMLElement>(".beda-game");
    if (!shell) return;
    if (width != null) shell.style.width = `${width}px`;
    if (height != null) shell.style.height = `${height}px`;
  }, [width, height]);

  useEffect(() => {
    let cancelled = false;
    const mark = () => {
      if (cancelled || !document.querySelector(".beda-game")) return;
      document.body.setAttribute("data-lobby-shot-ready", tab);
    };
    mark();
    const id = window.setInterval(mark, 50);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      document.body.removeAttribute("data-lobby-shot-ready");
    };
  }, [tab]);
  const player = resolveBeDaView({
    snapshot: { ...defaultSnapshot(), isDefault: false, mood: "happy" },
    missedDays: 0,
    sessionHappy: false,
    locale: "vi",
  });
  return (
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="vi" messages={vi} timeZone="Asia/Ho_Chi_Minh">
        <BeDaGameView
          locale="vi"
          tab={tab}
          sky={theme === "dark" ? "night" : "morning"}
          coinsLabel="1.250"
          streakLabel="7"
          soundOn
          quests={[]}
          bubbleKind="washed"
          progress={null}
          showPrettyLine={false}
          chestOpen={false}
          friendCount={4}
          selectedFriendId={friendId}
          toast={null}
          wavingId={null}
          look={DEFAULT_GAME_LOOK}
          wornIds={[]}
          ownedClipIds={NO_CLIPS}
          hearts={0}
          streakKept
          giftTaken={tab !== "care"}
          player={player}
          burst={0}
          homeHref="/check-in"
          onTab={() => undefined}
          onToggleSound={() => undefined}
          onSelectFriend={() => undefined}
          onFriendAction={() => undefined}
          onClaim={() => undefined}
          onLook={() => true}
          activeRoom={{ code: "2W8BX8", name: "2W8BX8", endsAt: "2026-11-30T17:00:00.000Z" }}
          hall={1}
          hallCount={12}
          hallCap={28}
          hallCounts={MOCK_HALLS}
          hallPickerOpen={picker}
          lobbyLive
          lobbySpawnSettled
          you={you}
        />
        {open ? <LobbyOpen /> : null}
      </NextIntlClientProvider>
    </QueryClientProvider>
  );
}

function LobbyOpen() {
  useEffect(() => {
    document.querySelector<HTMLButtonElement>("[data-testid=beda-current-room]")?.click();
  }, []);
  return null;
}