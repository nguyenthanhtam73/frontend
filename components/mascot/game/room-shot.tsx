"use client";

import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";

import { BeDaGameView } from "@/components/mascot/game/be-da-game-view";
import { DEFAULT_GAME_LOOK } from "@/lib/mascot/game/look";
import { defaultSnapshot, resolveBeDaView } from "@/lib/mascot/model";
import type { RoutineDTO } from "@/lib/types/routine";
import vi from "../../../messages/vi.json";
import "@/components/mascot/game/be-da-game.css";

const client = new QueryClient();
const NO_CLIPS: readonly string[] = [];

type PhongDevParams = {
  state: "empty" | "filled";
  open: boolean;
  initiallyEdit: boolean;
  theme: "light" | "dark";
  width: number | null;
  height: number | null;
};

function phongDevParamsFromSearch(): PhongDevParams {
  if (typeof window === "undefined") {
    return {
      state: "empty",
      open: false,
      initiallyEdit: false,
      theme: "light",
      width: null,
      height: null,
    };
  }
  const params = new URLSearchParams(window.location.search);
  const w = params.get("w");
  const h = params.get("h");
  return {
    state: params.get("routine") === "filled" ? "filled" : "empty",
    open: params.get("open") === "1" || params.get("sheet") === "1",
    initiallyEdit: params.get("edit") === "1",
    theme: params.get("theme") === "dark" ? "dark" : "light",
    width: w ? Number(w) : null,
    height: h ? Number(h) : null,
  };
}

const MOCK_ROUTINE: RoutineDTO = {
  user_id: "dev",
  routine_date: "2026-06-01",
  saved: true,
  morning: [
    { id: "m1", title: "Sữa rửa mặt gel dịu", category: "cleanser", completed: true },
    { id: "m2", title: "Kem chống nắng mỗi sáng", category: "spf", completed: false },
  ],
  evening: [
    { id: "e1", title: "Tẩy trang / rửa mặt", category: "cleanser", completed: false },
    { id: "e2", title: "Kem dưỡng ẩm", category: "moisturizer", completed: false },
  ],
};

export function RoomShot() {
  const [devParams, setDevParams] = useState<PhongDevParams>(phongDevParamsFromSearch);

  useEffect(() => {
    setDevParams(phongDevParamsFromSearch());
  }, []);

  const { state, open, initiallyEdit, theme, width, height } = devParams;

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  useEffect(() => {
    if (width == null && height == null) return;
    const shell = document.querySelector<HTMLElement>(".beda-game");
    if (!shell) return;
    if (width != null) shell.style.width = `${width}px`;
    if (height != null) shell.style.height = `${height}px`;
  }, [width, height]);

  const routine = state === "filled" ? MOCK_ROUTINE : null;
  const careSteps =
    routine == null
      ? []
      : [
          ...routine.morning.map((step) => ({ ...step, section: "morning" as const })),
          ...routine.evening.map((step) => ({ ...step, section: "evening" as const })),
        ];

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
          tab="care"
          sky={theme === "dark" ? "night" : "morning"}
          coinsLabel="1.250"
          streakLabel="7"
          soundOn
          quests={[]}
          careSteps={careSteps}
          routineData={routine}
          routineLoading={false}
          skinProfile={null}
          profileLoading={false}
          routineSheetInitiallyOpen={open}
          routineSheetInitiallyEdit={initiallyEdit}
          onSaveRoutineEdit={async () => true}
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
          ownedClipIds={NO_CLIPS}
          hearts={0}
          streakKept
          giftTaken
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
      </NextIntlClientProvider>
    </QueryClientProvider>
  );
}