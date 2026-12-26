"use client";

import { useEffect, useMemo, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { useTheme } from "next-themes";

import type { BedaCabinetDevPreview } from "@/components/mascot/game/be-da-cabinet-sheet";
import type { BedaJournalDevPreview } from "@/components/mascot/game/be-da-journal-sheet";
import type { BedaProgressDevPreview } from "@/components/mascot/game/be-da-progress-sheet";
import { BeDaGameView } from "@/components/mascot/game/be-da-game-view";
import { barTogether, shotPanel } from "@/components/mascot/game/tree-shot";
import { MOCK_CABINET_PRODUCTS } from "@/lib/mascot/game/beda-cabinet";
import { bedaJournalTodayKey } from "@/lib/mascot/game/beda-journal";
import { DEFAULT_GAME_LOOK } from "@/lib/mascot/game/look";
import { sampleSpaGuests } from "@/lib/mascot/game/spa-room";
import { defaultSnapshot, resolveBeDaView } from "@/lib/mascot/model";
import type { PhongDevParams } from "@/lib/mascot/game/phong-dev-params";
import { PHONG_DEV_DEFAULTS } from "@/lib/mascot/game/phong-dev-params";
import type { ProgressEntryDTO, ProgressTimelineDTO } from "@/lib/types/progress";
import type { RoutineDTO } from "@/lib/types/routine";
import vi from "../../../messages/vi.json";
import "@/components/mascot/game/be-da-game.css";

const client = new QueryClient();
const NO_CLIPS: readonly string[] = [];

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

function mockJournalEntries(today: string): ProgressEntryDTO[] {
  const prior = (offset: number) => {
    const d = new Date(`${today}T12:00:00+07:00`);
    d.setDate(d.getDate() - offset);
    return d.toISOString().slice(0, 10);
  };
  return [
    {
      id: "dev-today",
      check_date: today,
      created_at: `${today}T01:30:00Z`,
      user_note: "Da ổn, hơi căng buổi sáng",
      tags: ["dry"],
      symptoms: [],
      image_urls: [],
      status: "completed",
      snippet: "Da cần thêm dưỡng ẩm nhẹ.",
    },
    {
      id: "dev-1",
      check_date: prior(1),
      created_at: `${prior(1)}T01:00:00Z`,
      tags: ["oily"],
      image_urls: [],
      status: "completed",
      user_note: "Hơi bóng trán",
    },
    {
      id: "dev-2",
      check_date: prior(3),
      created_at: `${prior(3)}T01:00:00Z`,
      tags: ["sensitive"],
      image_urls: [],
      status: "completed",
    },
  ];
}

function journalDevPreview(dev: PhongDevParams): BedaJournalDevPreview | undefined {
  if (dev.journalPreview === "today") {
    return { mode: "today", entries: mockJournalEntries(bedaJournalTodayKey()) };
  }
  if (dev.journalPreview === "form" || dev.journalOpen) return { mode: "form" };
  return undefined;
}

function cabinetDevPreview(dev: PhongDevParams): BedaCabinetDevPreview | undefined {
  if (!dev.cabinetOpen) return undefined;
  if (dev.cabinetPreview === "error") return { mode: "load_error" };
  if (dev.cabinetPreview === "empty") return { mode: "empty" };
  if (dev.cabinetPreview === "add") return { mode: "add" };
  return { mode: "list", products: MOCK_CABINET_PRODUCTS };
}

function mockProgressTimeline(mode: "populated" | "single" | "empty"): ProgressTimelineDTO {
  const baseSummary = {
    total_checks: mode === "empty" ? 1 : 4,
    streak_days: 5,
    comparison: { trend: "up" as const, headline_pct: 8 },
  };
  if (mode === "empty") {
    return {
      range_days: 30,
      to: "2026-06-01",
      total: 1,
      entries: [
        {
          id: "dev-note",
          check_date: "2026-05-30",
          created_at: "2026-05-30T01:00:00Z",
          image_urls: [],
          status: "completed",
          user_note: "Chưa có ảnh",
        },
      ],
      summary: baseSummary,
    };
  }
  const newest = {
    id: "dev-after",
    check_date: "2026-05-28",
    created_at: "2026-05-28T08:00:00Z",
    image_urls: ["/uploads/dev-after.jpg"],
    status: "completed" as const,
    gauges: { overall: 0.72, hydration: 0.7, clarity: 0.68, barrier: 0.71 },
  };
  const oldest = {
    id: "dev-before",
    check_date: "2026-05-01",
    created_at: "2026-05-01T08:00:00Z",
    image_urls: ["/uploads/dev-before.jpg"],
    status: "completed" as const,
    gauges: { overall: 0.58, hydration: 0.55, clarity: 0.54, barrier: 0.57 },
  };
  const entries =
    mode === "single"
      ? [newest]
      : [
          newest,
          oldest,
          {
            id: "dev-mid",
            check_date: "2026-05-14",
            created_at: "2026-05-14T08:00:00Z",
            image_urls: ["/uploads/dev-mid.jpg"],
            status: "completed" as const,
            gauges: { overall: 0.64 },
          },
        ];
  return {
    range_days: 30,
    to: "2026-06-01",
    total: entries.length,
    entries,
    summary: baseSummary,
  };
}

function progressDevPreview(dev: PhongDevParams): BedaProgressDevPreview | undefined {
  if (!dev.progressOpen) return undefined;
  if (dev.progressPreview === "error") return { mode: "load_error" };
  const data = mockProgressTimeline(dev.progressPreview === "single" ? "single" : dev.progressPreview === "empty" ? "empty" : "populated");
  if (dev.progressPreview === "single") return { mode: "single", data };
  if (dev.progressPreview === "empty") return { mode: "empty", data };
  return { mode: "populated", data };
}

export function RoomShot({ dev = PHONG_DEV_DEFAULTS }: { dev?: PhongDevParams }) {
  const {
    state,
    open,
    initiallyEdit,
    theme,
    width,
    height,
    journalOpen,
    speechBubble,
    cabinetOpen,
    progressOpen,
    spaOpen,
    spaFriendId,
    spaNearTree,
  } = dev;
  const journalPreview = useMemo(() => journalDevPreview(dev), [dev]);
  const cabinetPreview = useMemo(() => cabinetDevPreview(dev), [dev]);
  const progressPreview = useMemo(() => progressDevPreview(dev), [dev]);
  const { setTheme } = useTheme();
  const [activeTheme, setActiveTheme] = useState<"light" | "dark">(() => readThemeFromLocation(theme));

  useEffect(() => {
    setActiveTheme(readThemeFromLocation(theme));
  }, [theme]);

  useEffect(() => {
    setTheme(activeTheme);
  }, [activeTheme, setTheme]);

  useEffect(() => {
    if (width == null && height == null) return;
    const shell = document.querySelector<HTMLElement>(".beda-game");
    if (!shell) return;
    if (width != null) shell.style.width = `${width}px`;
    if (height != null) shell.style.height = `${height}px`;
  }, [width, height]);

  useEffect(() => {
    const ready = spaOpen ? "spa" : "care";
    let cancelled = false;
    const mark = () => {
      if (cancelled || !document.querySelector(".beda-game")) return;
      document.body.setAttribute("data-phong-shot-ready", ready);
    };
    mark();
    const id = window.setInterval(mark, 50);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      document.body.removeAttribute("data-phong-shot-ready");
    };
  }, [spaOpen]);

  const routine = state === "filled" ? MOCK_ROUTINE : null;
  const careSteps =
    routine == null
      ? []
      : [
          ...routine.morning.map((step) => ({ ...step, section: "morning" as const })),
          ...routine.evening.map((step) => ({ ...step, section: "evening" as const })),
        ];

  const player = resolveBeDaView({
    snapshot: {
      ...defaultSnapshot(),
      isDefault: false,
      mood: "happy",
      glowProgress: dev.admin ? 0.9 : null,
      nearLevelUp: dev.admin,
    },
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
          sky={activeTheme === "dark" ? "night" : "morning"}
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
          journalSheetInitiallyOpen={journalOpen}
          journalDevPreview={journalPreview}
          cabinetSheetInitiallyOpen={cabinetOpen}
          cabinetDevPreview={cabinetPreview}
          progressSheetInitiallyOpen={progressOpen}
          progressDevPreview={progressPreview}
          onSaveRoutineEdit={async () => true}
          bubbleKind={speechBubble ? "wash" : "washed"}
          chestOpen={false}
          friendCount={4}
          selectedFriendId={spaFriendId}
          together={spaOpen ? barTogether : null}
          tree={spaOpen ? shotPanel("s3", null) : null}
          spa={
            spaOpen
              ? {
                  code: "DA7K2M",
                  count: 5,
                  cap: 8,
                  guests: sampleSpaGuests(new Set()),
                  you: spaNearTree ? { x: 0.5, y: 0.795 } : undefined,
                  youNickname: spaNearTree ? "Darwin" : undefined,
                  notice: null,
                  daysLeft: 5,
                }
              : null
          }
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
          introResetAdmin={dev.admin}
        />
      </NextIntlClientProvider>
    </QueryClientProvider>
  );
}

function readThemeFromLocation(fallback: "light" | "dark"): "light" | "dark" {
  if (typeof window === "undefined") return fallback;
  const raw = new URLSearchParams(window.location.search).get("theme");
  if (raw === "dark") return "dark";
  if (raw === "light") return "light";
  return fallback;
}