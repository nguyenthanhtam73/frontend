"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";

import type { BedaRoutineManualEditBody } from "@/components/mascot/game/be-da-routine-sheet";
import { BeDaGameOpening } from "@/components/mascot/game/be-da-game-opening";
import { BeDaGameView, type GameTab, type GameToast } from "@/components/mascot/game/be-da-game-view";
import { syncGiftBalance } from "@/lib/mascot/game/companion-gift";
import { XuShopScreen } from "@/components/mascot/game/be-da-xu-shop";
import { useRouter } from "@/i18n/navigation";
import { apiGet, apiPost } from "@/lib/api-client";
import { usageQueryKey } from "@/lib/api/usage";
import { fetchMascot, mascotQueryKey } from "@/lib/api/mascot";
import { fetchSkinProfile, skinProfileQueryKey } from "@/lib/api/profile";
import {
  createGameRoutine,
  type QuickSkinPick,
} from "@/lib/mascot/game/beda-routine-create";
import {
  BEDA_SHEET_CACHE,
  bedaSheetUserScope,
  readBedaSheetMemoryCache,
  writeBedaSheetMemoryCache,
} from "@/lib/mascot/game/beda-sheet-cache";
import { skinTypeFromProfile } from "@/lib/routine/step-details";
import type { SkinProfileResponse } from "@/lib/types/profile";
import { introResetHref } from "@/lib/mascot/intro";
import { getAccessToken } from "@/lib/auth-token";
import { useBeDaView } from "@/lib/hooks/use-mascot";
import { useStreak } from "@/lib/hooks/use-streak";
import { formatGameCoins, walletXu } from "@/lib/mascot/game/coins";
import {
  claimDailyQuestChest,
  emptyQuestGrant,
  normalizeQuestGrant,
  type QuestChestGrant,
} from "@/lib/mascot/game/quest-chest";
import { useLobbyPresence } from "@/components/mascot/game/use-lobby-presence";
import { CaroLayer } from "@/components/mascot/game/be-da-caro-layer";
import { targetCard, useCaro, type CaroTarget } from "@/components/mascot/game/use-caro";
import type { CaroEvent } from "@/lib/mascot/game/caro";
import type { LobbyActor } from "@/lib/mascot/game/lobby-live";
import { useAiActivities, type AiNotice } from "@/components/mascot/game/use-ai-activities";
import { BeDaLobbyAiInvite } from "@/components/mascot/game/be-da-lobby-ai-invite";
import { AI_PERSONA_NAMES, isAiPersona } from "@/lib/mascot/game/companion";
import { useRoomShared } from "@/components/mascot/game/use-room-shared";
import { useRoomTree } from "@/components/mascot/game/use-room-tree";
import { useSpaRoom } from "@/components/mascot/game/use-spa-room";
import type { RoomEvent } from "@/lib/mascot/game/spa-room";
import { localePath } from "@/lib/mascot/game/path";
import {
  GAME_CHEST_EVENING_KEY,
  GAME_CHEST_MORNING_KEY,
  GAME_WAVE_KEY,
  chestClaimedSessions,
  readDayFlag,
  readSoundEnabled,
  writeDayFlag,
  writeSoundEnabled,
} from "@/lib/mascot/game/prefs";
import { routineSummary } from "@/lib/mascot/game/missions";
import { checkedInOnDay, gameBubbleKind, gameQuests } from "@/lib/mascot/game/quests";
import { skyPeriod } from "@/lib/mascot/game/sky";
import {
  DEFAULT_GAME_LOOK,
  genderLook,
  readGameLook,
  saveGameLook,
  type GameLook,
} from "@/lib/mascot/game/look";
import { mascotFeatureEnabled } from "@/lib/mascot/feature";
import { equippedGameLook } from "@/lib/mascot/game/wardrobe";
import { gearChanged } from "@/lib/mascot/game/closet";
import { saveClosetGear } from "@/lib/mascot/game/mascot-wear";
import { pushLoiEvent } from "@/lib/mascot/loi-noi";
import { useLoiText, useOpenLoiLine } from "@/lib/mascot/use-loi-noi";
import {
  closetFromOwned,
  shopClosetItems,
  XU_SHOP_QUERY_KEY,
  getXuShop,
  type ShopCatalog,
} from "@/lib/mascot/game/xu-shop";
import { isTreeWearClip } from "@/lib/mascot/game/room-tree";
import { playGameTing } from "@/lib/mascot/game/sound";
import { gameRoomView } from "@/lib/mascot/game/room-view";
import {
  createSpaRoom,
  listMySpaRooms,
  mergeSpaRoomCodes,
  readRememberedSpaRooms,
  rememberSpaRoom,
  roomLockFromError,
  spaProblemFromError,
} from "@/lib/mascot/game/spa-room-api";
import {
  SPA_TAB_KEY,
  normalizeRoomCode,
  pickActiveRoom,
  remainingRoomDays,
  roomInvitePath,
  type RoomClock,
  type SpaNotice,
} from "@/lib/mascot/game/spa-room";
import { accessoryUnlocked } from "@/lib/mascot/glow";
import { useAuthStore } from "@/lib/stores/auth-store";
import { isSessionComplete } from "@/lib/mascot/pose";
import { useBeDaPoseStore } from "@/lib/mascot/pose-store";
import { keepAffiliate } from "@/lib/routine/affiliate-link";
import {
  pendingChestSession,
  routineDayKey,
  sessionComplete,
  sessionOpen,
  type RoutineSession,
} from "@/lib/routine/session-window";
import {
  optimisticRoutineTodayTick,
  readRoutineTodayQuery,
  writeRoutineTodayQuery,
} from "@/lib/routine/routine-today-query-client";
import { routineTickBody, routineTodayQueryKey } from "@/lib/routine/today-query";
import type { RoutineDTO, RoutineStepDTO } from "@/lib/types/routine";

import "@/components/mascot/game/be-da-game.css";
import "@/components/mascot/game/be-da-ai.css";
import "@/components/mascot/game/be-da-xu-shop.css";
import "@/components/mascot/game/be-da-caro.css";

const EMPTY_OWNED: readonly string[] = [];
/** Set by a room screen so the lobby route opens the quest sheet on arrival. */
const OPEN_MISSIONS_KEY = "beda-open-missions";

export function BeDaGameScreen({ roomCode = null }: { roomCode?: string | null }) {
  const locale = useLocale();
  const tMascot = useTranslations("mascot");
  const router = useRouter();
  const queryClient = useQueryClient();
  const code = roomCode ? normalizeRoomCode(roomCode) : null;
  const inSpa = roomCode != null;
  const today = routineDayKey();
  const user = useAuthStore((s) => s.user);
  const closetAdmin = user?.is_admin === true;
  const hasAuth = !!user || !!getAccessToken();
  const { view: homeView, figureDeferred, genderKnown } = useBeDaView();
  const view = useMemo(() => gameRoomView(homeView), [homeView]);
  const streak = useStreak();
  const mascotQuery = useQuery({
    queryKey: mascotQueryKey,
    queryFn: fetchMascot,
    enabled: hasAuth,
    staleTime: 30_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  const ownedClipIds = useMemo(
    () => mascotQuery.data?.ownedItems.map((item) => item.id) ?? EMPTY_OWNED,
    [mascotQuery.data],
  );
  const [shopOpen, setShopOpen] = useState(false);
  const shopQuery = useQuery({
    queryKey: XU_SHOP_QUERY_KEY,
    queryFn: getXuShop,
    enabled: hasAuth && mascotFeatureEnabled(user),
    staleTime: 15_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  const loiText = useLoiText();
  useOpenLoiLine({
    ready: !streak.isLoading && !mascotQuery.isLoading,
    missedDays: mascotQuery.data?.missedDays ?? null,
    streak: streak.data?.current_streak ?? null,
  });
  const shopCloset = useMemo(() => {
    if (shopQuery.data) return shopClosetItems(shopQuery.data);
    return closetFromOwned(mascotQuery.data?.ownedItems ?? []);
  }, [shopQuery.data, mascotQuery.data]);
  const sheetScope = bedaSheetUserScope(user?.id);
  const cachedRoutine = useMemo(
    () => readBedaSheetMemoryCache<RoutineDTO>(BEDA_SHEET_CACHE.routineToday, sheetScope),
    [sheetScope],
  );
  const cachedProfile = useMemo(
    () => readBedaSheetMemoryCache<SkinProfileResponse>(BEDA_SHEET_CACHE.skinProfile, sheetScope),
    [sheetScope],
  );
  const routineQuery = useQuery({
    queryKey: routineTodayQueryKey,
    queryFn: async () => {
      const data = await apiGet<RoutineDTO>("/api/v1/routines", { toastOnError: false });
      writeBedaSheetMemoryCache(BEDA_SHEET_CACHE.routineToday, data, sheetScope);
      return data;
    },
    enabled: hasAuth && !!sheetScope,
    staleTime: 60_000,
    retry: 1,
    ...(cachedRoutine ? { initialData: cachedRoutine } : {}),
    refetchOnMount: true,
    refetchOnWindowFocus: false,
  });
  const skinProfileQuery = useQuery({
    queryKey: skinProfileQueryKey,
    queryFn: async () => {
      const data = await fetchSkinProfile();
      writeBedaSheetMemoryCache(BEDA_SHEET_CACHE.skinProfile, data, sheetScope);
      return data;
    },
    enabled: hasAuth && !!sheetScope,
    staleTime: 60_000,
    retry: 1,
    ...(cachedProfile ? { initialData: cachedProfile } : {}),
    refetchOnWindowFocus: false,
  });
  const [routineTickError, setRoutineTickError] = useState<string | null>(null);
  const [pendingRoutineSteps, setPendingRoutineSteps] = useState<Set<string>>(() => new Set());
  const [routineCreateLoading, setRoutineCreateLoading] = useState(false);
  const [routineCreateError, setRoutineCreateError] = useState<string | null>(null);
  const [routineSaveEditLoading, setRoutineSaveEditLoading] = useState(false);
  const [routineSaveEditError, setRoutineSaveEditError] = useState<string | null>(null);

  const [tab, setTab] = useState<GameTab>("care");
  const [soundOn, setSoundOn] = useState(true);
  const [waved, setWaved] = useState(false);
  const [claimedMorning, setClaimedMorning] = useState(false);
  const [claimedEvening, setClaimedEvening] = useState(false);
  const [ready, setReady] = useState(false);
  const [chestDismissed, setChestDismissed] = useState(false);
  const [holdingChest, setHoldingChest] = useState(false);
  const [claimSession, setClaimSession] = useState<RoutineSession | null>(null);
  const claimLock = useRef(false);
  const claimedSession = useRef<RoutineSession | null>(null);
  const [selectedFriendId, setSelectedFriendId] = useState("");
  const [createProblem, setCreateProblem] = useState<SpaNotice>(null);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [myRooms, setMyRooms] = useState<string[]>([]);
  const [roomLock, setRoomLock] = useState<RoomClock | null>(null);
  const [toast, setToast] = useState<GameToast>(null);
  const [look, setLook] = useState<GameLook>(DEFAULT_GAME_LOOK);
  const presented = useMemo(() => genderLook(look, view.gender), [look, view.gender]);
  const [wornLook, setWornLook] = useState<GameLook | null>(null);
  const [burst, setBurst] = useState(0);
  const soundRef = useRef(true);
  const autoChest = useRef<string | null>(null);
  soundRef.current = soundOn;

  useEffect(() => {
    setSoundOn(readSoundEnabled(localStorage));
    // A removed item stays in storage. The figure wears the default until they pick again.
    const stored = readGameLook(localStorage);
    const shown = equippedGameLook(stored, { admin: closetAdmin });
    setLook(shown);
    setWornLook(stored ? shown : null);
    setWaved(readDayFlag(localStorage, GAME_WAVE_KEY, today));
    const claimed = chestClaimedSessions(localStorage, today);
    setClaimedMorning(claimed.morning);
    setClaimedEvening(claimed.evening);
    setReady(true);
    const root = document.documentElement;
    const prevHtml = root.style.overflow;
    const prevBody = document.body.style.overflow;
    root.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.body.dataset.bedaGame = "on";
    return () => {
      delete document.body.dataset.bedaGame;
      root.style.overflow = prevHtml;
      document.body.style.overflow = prevBody;
    };
  }, [today, closetAdmin]);

  useEffect(() => {
    if (!ready || !mascotQuery.data) return;
    const raw = mascotQuery.data.loadout.accessories.find((item) => isTreeWearClip(item.id))?.id ?? null;
    if (!raw || !isTreeWearClip(raw)) return;
    if (!mascotQuery.data.ownedItems.some((item) => item.id === raw && !item.previewOnly)) return;
    const server = raw;
    setLook((current) => {
      if (current.clip === server) return current;
      const next = { ...current, clip: server };
      if (!saveGameLook(localStorage, next)) return current;
      setWornLook(next);
      return next;
    });
  }, [ready, mascotQuery.data]);

  const morning = routineQuery.data?.morning ?? [];
  const evening = routineQuery.data?.evening ?? [];
  const careSteps = useMemo(() => {
    const am = routineQuery.data?.morning ?? [];
    const pm = routineQuery.data?.evening ?? [];
    return [
      ...am.map((step) => ({ ...step, section: "morning" as const })),
      ...pm.map((step) => ({ ...step, section: "evening" as const })),
    ];
  }, [routineQuery.data]);
  const commitTicks = useCallback(
    async (next: RoutineDTO, stepId?: string) => {
      const previous = optimisticRoutineTodayTick(queryClient, next);
      if (stepId) {
        setPendingRoutineSteps((cur) => new Set(cur).add(stepId));
      }
      setRoutineTickError(null);
      try {
        const saved = await apiPost<RoutineDTO>("/api/v1/routines", routineTickBody(next), { toastOnError: false });
        const stored = saved
          ? { ...saved, morning: keepAffiliate(next.morning, saved.morning), evening: keepAffiliate(next.evening, saved.evening) }
          : next;
        writeRoutineTodayQuery(queryClient, stored);
        writeBedaSheetMemoryCache(BEDA_SHEET_CACHE.routineToday, stored, sheetScope);
        const woke =
          isSessionComplete(stored.morning) ||
          isSessionComplete(stored.evening) ||
          (stored.morning.length + stored.evening.length > 0 &&
            stored.morning.every((step) => step.completed) &&
            stored.evening.every((step) => step.completed));
        if (woke) useBeDaPoseStore.getState().setSessionHappy(true);
        await queryClient.invalidateQueries({ queryKey: routineTodayQueryKey });
        await queryClient.invalidateQueries({ queryKey: mascotQueryKey });
      } catch {
        writeRoutineTodayQuery(queryClient, previous);
        setRoutineTickError(tMascot("game.routineTickError"));
      } finally {
        if (stepId) {
          setPendingRoutineSteps((cur) => {
            const out = new Set(cur);
            out.delete(stepId);
            return out;
          });
        }
      }
    },
    [queryClient, sheetScope, tMascot],
  );
  const toggleCareStep = useCallback(
    (step: { id: string; section: "morning" | "evening" }) => {
      if (!sessionOpen(step.section)) return;
      const current = readRoutineTodayQuery(queryClient) ?? routineQuery.data;
      if (!current) return;
      const next: RoutineDTO = {
        ...current,
        [step.section]: current[step.section].map((item) =>
          item.id === step.id ? { ...item, completed: !item.completed } : item,
        ),
      };
      void commitTicks(next, step.id);
    },
    [commitTicks, queryClient, routineQuery.data],
  );
  const retryRoutineSheetLoads = useCallback(() => {
    void (routineQuery.isError ? routineQuery.refetch() : Promise.resolve());
    void (skinProfileQuery.isError ? skinProfileQuery.refetch() : Promise.resolve());
  }, [routineQuery, skinProfileQuery]);

  const createRoutineInGame = useCallback(
    async (quickPick?: QuickSkinPick) => {
      if (routineCreateLoading) return;
      if (routineQuery.isError || skinProfileQuery.isError) return;
      setRoutineCreateLoading(true);
      setRoutineCreateError(null);
      try {
        const result = await createGameRoutine({
          locale,
          profile: skinProfileQuery.data ?? null,
          priorRoutine: routineQuery.data ?? null,
          quickPick,
        });
        if (!result.ok) {
          if (result.profileCommitted) {
            await queryClient.invalidateQueries({ queryKey: skinProfileQueryKey });
          }
          setRoutineCreateError(tMascot("game.routineCreateError"));
          return;
        }
        writeRoutineTodayQuery(queryClient, result.routine);
        writeBedaSheetMemoryCache(BEDA_SHEET_CACHE.routineToday, result.routine, sheetScope);
        await queryClient.invalidateQueries({ queryKey: routineTodayQueryKey });
        await queryClient.invalidateQueries({ queryKey: skinProfileQueryKey });
        await queryClient.invalidateQueries({ queryKey: mascotQueryKey });
      } finally {
        setRoutineCreateLoading(false);
      }
    },
    [
      locale,
      queryClient,
      routineCreateLoading,
      routineQuery.data,
      routineQuery.isError,
      sheetScope,
      skinProfileQuery.data,
      skinProfileQuery.isError,
      tMascot,
    ],
  );
  const saveRoutineEdit = useCallback(
    async (body: BedaRoutineManualEditBody): Promise<boolean> => {
      if (routineSaveEditLoading) return false;
      setRoutineSaveEditLoading(true);
      setRoutineSaveEditError(null);
      const previous = readRoutineTodayQuery(queryClient);
      try {
        const saved = await apiPost<RoutineDTO>("/api/v1/routines", body, { toastOnError: false });
        if (!saved) {
          setRoutineSaveEditError(tMascot("game.routineEditSaveError"));
          return false;
        }
        const stored = {
          ...saved,
          morning: keepAffiliate(previous?.morning ?? saved.morning, saved.morning),
          evening: keepAffiliate(previous?.evening ?? saved.evening, saved.evening),
        };
        writeRoutineTodayQuery(queryClient, stored);
        writeBedaSheetMemoryCache(BEDA_SHEET_CACHE.routineToday, stored, sheetScope);
        await queryClient.invalidateQueries({ queryKey: routineTodayQueryKey });
        await queryClient.invalidateQueries({ queryKey: mascotQueryKey });
        await queryClient.invalidateQueries({ queryKey: usageQueryKey });
        return true;
      } catch {
        setRoutineSaveEditError(tMascot("game.routineEditSaveError"));
        return false;
      } finally {
        setRoutineSaveEditLoading(false);
      }
    },
    [queryClient, routineSaveEditLoading, sheetScope, tMascot],
  );

  const finishCareSteps = useCallback(() => {
    const current = readRoutineTodayQuery(queryClient) ?? routineQuery.data;
    if (!current) return;
    const done = (steps: RoutineStepDTO[]) => steps.map((item) => ({ ...item, completed: true }));
    const morningOpen = sessionOpen("morning");
    const eveningOpen = sessionOpen("evening");
    void commitTicks({
      ...current,
      morning: morningOpen ? done(current.morning) : current.morning,
      evening: eveningOpen ? done(current.evening) : current.evening,
    });
  }, [commitTicks, queryClient, routineQuery.data]);
  const routineToday = mascotQuery.data?.routineToday ?? null;
  const quests = gameQuests({ morning, routineToday, wavedToday: waved });
  const day = routineSummary(careSteps);
  const morningDone = sessionComplete(morning);
  const eveningDone = sessionComplete(evening);
  const pendingChest = pendingChestSession({
    morningDone,
    eveningDone,
    morningClaimed: claimedMorning,
    eveningClaimed: claimedEvening,
  });
  const canChest = pendingChest != null;

  useEffect(() => {
    if (roomCode) return;
    let saved: string | null = null;
    try {
      saved = sessionStorage.getItem(SPA_TAB_KEY);
    } catch {
      return;
    }
    if (saved !== "lobby" && saved !== "care" && saved !== "wardrobe" && saved !== "quests") return;
    setTab(saved);
    try {
      if (sessionStorage.getItem(OPEN_MISSIONS_KEY) === "1") {
        sessionStorage.removeItem(OPEN_MISSIONS_KEY);
        setMissionRequest((n) => n + 1);
      }
    } catch {
      /* storage unavailable */
    }
    const id = window.setTimeout(() => {
      try {
        sessionStorage.removeItem(SPA_TAB_KEY);
      } catch {
        /* ignore */
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [roomCode]);

  // `/be-da?tab=lobby` asks for the Shared Lobby, so a waiting chest must not pull her away.
  const askedLobby = useRef(false);
  useEffect(() => {
    if (roomCode || new URLSearchParams(window.location.search).get("tab") !== "lobby") return;
    askedLobby.current = true;
    setTab("lobby");
    setChestDismissed(true);
  }, [roomCode]);

  useEffect(() => {
    if (!ready || !pendingChest || roomCode || askedLobby.current) return;
    if (autoChest.current === pendingChest) return;
    autoChest.current = pendingChest;
    setChestDismissed(false);
    setTab("quests");
  }, [ready, pendingChest, roomCode]);

  useEffect(() => {
    if (!toast) return;
    const ms = toast.kind === "ai-invited" ? 6000 : toast.kind === "gift" || toast.kind === "ai-friend" ? 4200 : 2800;
    const id = window.setTimeout(() => setToast(null), ms);
    return () => window.clearTimeout(id);
  }, [toast]);

  const notifyAi = useCallback((notice: AiNotice) => {
    setToast((current) => {
      const gift = current && "kind" in current && current.kind === "gift";
      // Friendship points must not wipe the xu a companion just gave.
      return gift && notice.kind === "ai-friend" && !notice.leveledUp ? current : notice;
    });
    setBurst((n) => n + 1);
    playGameTing(soundRef.current);
  }, []);
  const ai = useAiActivities({
    enabled: !inSpa && hasAuth && mascotFeatureEnabled(user),
    userId: user?.id,
    notify: notifyAi,
  });
  const [caroLive, setCaroLive] = useState(false);
  const [missionRequest, setMissionRequest] = useState(0);
  const actorsRef = useRef<readonly LobbyActor[]>([]);
  const findCaroAppearance = useCallback((lobbyId: string) => {
    const actor = actorsRef.current.find((item) => item.id === lobbyId);
    if (!actor) return null;
    return { gender: actor.gender === "male" ? ("male" as const) : ("female" as const), look: actor.look };
  }, []);
  const caro = useCaro({
    enabled: hasAuth && mascotFeatureEnabled(user),
    live: caroLive,
    findAppearance: findCaroAppearance,
  });
  const forwardCaro = caro.onEvent;
  const onCaroEvent = useCallback(
    (event: CaroEvent) => {
      if (event.op === "caro_match_start" || event.op === "caro_challenge") playGameTing(soundRef.current);
      forwardCaro(event);
    },
    [forwardCaro],
  );
  const presence = useLobbyPresence({
    active: (tab === "lobby" || caro.keepSocket) && !inSpa,
    onCaro: onCaroEvent,
    look: presented,
    gender: genderKnown ? view.gender : undefined,
    genderReady: genderKnown,
    user,
    onRemoteEmote: (event) => {
      setToast(event);
      setBurst((n) => n + 1);
      playGameTing(soundRef.current);
    },
    onBotReply: () => playGameTing(soundRef.current),
    onGift: (gift) => {
      syncGiftBalance(queryClient, gift.balance);
      setToast({ kind: "gift", name: gift.name, message: gift.message, coins: gift.coins });
      setBurst((n) => n + 1);
    },
    onFriendship: ai.onFriendshipFrame,
    onEnterRoom: joinRoom,
  });
  const treeListen = useRef<(event: RoomEvent & { tree: NonNullable<RoomEvent["tree"]> }) => void>(() => undefined);
  const spaRoom = useSpaRoom({
    active: code != null,
    code,
    look: presented,
    gender: genderKnown ? view.gender : undefined,
    genderReady: genderKnown,
    user,
    onTreeEvent: (event) => treeListen.current(event),
    onRemoteEmote: (event) => {
      if (event.kind === "nudge") {
        setToast({
          kind: "nudge",
          message: event.message,
          variant: event.variant,
          type: event.type,
          nudgeType: event.nudgeType,
        });
      }
      else setToast(event);
      setBurst((n) => n + 1);
      playGameTing(soundRef.current);
    },
    onBotReply: () => playGameTing(soundRef.current),
    onCaro: onCaroEvent,
  });
  actorsRef.current = presence.actors;
  const socketLive = inSpa ? spaRoom.live : presence.live;
  useEffect(() => setCaroLive(socketLive), [socketLive]);
  const together = useRoomShared(code, code != null && spaRoom.entry === "room", user?.id ?? null);
  const tree = useRoomTree(
    code,
    code != null && spaRoom.entry === "room" && mascotFeatureEnabled(user),
    "",
    together.applyBalance,
    treeListen,
  );

  useEffect(() => {
    if (!code || !spaRoom.serverCode || spaRoom.serverCode === code) return;
    router.replace(roomInvitePath(spaRoom.serverCode));
  }, [code, router, spaRoom.serverCode]);

  function feedback() {
    setBurst((n) => n + 1);
    playGameTing(soundRef.current);
  }

  function onTab(next: GameTab) {
    feedback();
    askedLobby.current = false;
    if (next === "quests") {
      setChestDismissed(true);
      setTab("quests");
      return;
    }
    if (next === "lobby") setChestDismissed(true);
    if (next === "care") setChestDismissed(true);
    setTab(next);
  }

  function onToggleSound() {
    const next = !soundRef.current;
    writeSoundEnabled(localStorage, next);
    setSoundOn(next);
    if (next) playGameTing(true);
  }

  useEffect(() => {
    if (tab !== "lobby" || inSpa) return;
    let cancel = false;
    const remembered = readRememberedSpaRooms(localStorage);
    setMyRooms(remembered);
    void listMySpaRooms()
      .then((rooms) => {
        if (cancel) return;
        setRoomLock(pickActiveRoom(rooms));
        const open = rooms.filter((room) => !room.endsAt || Date.parse(room.endsAt) > Date.now());
        setMyRooms(
          rooms.length === 0
            ? readRememberedSpaRooms(localStorage)
            : mergeSpaRoomCodes(localStorage, open.map((room) => room.code)),
        );
      })
      .catch(() => {
        if (!cancel) setMyRooms(readRememberedSpaRooms(localStorage));
      });
    return () => {
      cancel = true;
    };
  }, [tab, inSpa]);

  function leaveSpa(next: GameTab) {
    try {
      sessionStorage.setItem(SPA_TAB_KEY, next);
    } catch {
      /* the route change still leaves the room */
    }
    router.push("/be-da");
  }

  function challengeCaro(target: CaroTarget) {
    const card = targetCard(target);
    if (card) caro.open(card);
  }

  function earnXu() {
    if (inSpa) {
      try {
        sessionStorage.setItem(OPEN_MISSIONS_KEY, "1");
      } catch {
        /* the quest tab still opens */
      }
      leaveSpa("quests");
      return;
    }
    setMissionRequest((n) => n + 1);
  }

  function joinRoom(next: string) {
    rememberSpaRoom(localStorage, next);
    router.push(roomInvitePath(next));
  }

  async function createRoom(treeType?: string) {
    if (creatingRoom) return;
    setCreatingRoom(true);
    setCreateProblem(null);
    try {
      const created = await createSpaRoom(treeType);
      const next = normalizeRoomCode(created.code);
      if (!next) {
        setCreateProblem("offline");
        return;
      }
      rememberSpaRoom(localStorage, next);
      setMyRooms(readRememberedSpaRooms(localStorage));
      router.push(roomInvitePath(next));
    } catch (err) {
      const problem = spaProblemFromError(err);
      const lock = roomLockFromError(err);
      setCreateProblem(problem);
      if (lock) setRoomLock(lock);
      if (problem === "too-many" || problem === "already-in") {
        try {
          const rooms = await listMySpaRooms();
          if (!lock) setRoomLock(pickActiveRoom(rooms));
          setMyRooms(mergeSpaRoomCodes(localStorage, rooms.map((room) => room.code)));
        } catch {
          setMyRooms(readRememberedSpaRooms(localStorage));
        }
      } else {
        setMyRooms(readRememberedSpaRooms(localStorage));
      }
    } finally {
      setCreatingRoom(false);
    }
  }

  function onFriendAction(kind: "wave" | "heart" | "outfit" | "cheer" | "poke") {
    if (inSpa) {
      const guest = spaRoom.guests.find((item) => item.id === selectedFriendId);
      if (!guest) return;
      feedback();
      // A companion answers in its own speech bubble.
      if (!guest.isBot) setToast({ name: guest.nickname, kind });
      spaRoom.emote(guest, kind);
      return;
    }
    const friend = presence.actors.find((item) => item.id === selectedFriendId);
    if (!friend || (!friend.isBot && (kind === "cheer" || kind === "poke"))) return;
    feedback();
    if (!friend.isBot) setToast({ name: friend.nickname, kind });
    presence.emote(friend, kind);
    if (kind !== "wave") return;
    if (waved) return;
    writeDayFlag(localStorage, GAME_WAVE_KEY, today);
    setWaved(true);
  }

  async function onClaim(): Promise<QuestChestGrant> {
    const session = pendingChest;
    if (!session || claimLock.current || claimedSession.current === session) return emptyQuestGrant();
    claimLock.current = true;
    setHoldingChest(true);
    setClaimSession(session);
    try {
      feedback();
      const grant = normalizeQuestGrant(await claimDailyQuestChest(session));
      if (session === "morning") {
        writeDayFlag(localStorage, GAME_CHEST_MORNING_KEY, today);
        setClaimedMorning(true);
      } else {
        writeDayFlag(localStorage, GAME_CHEST_EVENING_KEY, today);
        setClaimedEvening(true);
      }
      claimedSession.current = session;
      if (grant.balance != null) {
        queryClient.setQueryData<ShopCatalog>(XU_SHOP_QUERY_KEY, (prev) =>
          prev ? { ...prev, balance: grant.balance! } : prev,
        );
      }
      void queryClient.invalidateQueries({ queryKey: XU_SHOP_QUERY_KEY });
      return grant;
    } catch (err) {
      claimLock.current = false;
      setHoldingChest(false);
      setClaimSession(null);
      throw err;
    }
  }

  function onChestClose() {
    const finished = claimSession != null;
    claimLock.current = false;
    setHoldingChest(false);
    setClaimSession(null);
    if (finished && pendingChest && claimedSession.current !== pendingChest) {
      setChestDismissed(false);
      setTab("quests");
      return;
    }
    setChestDismissed(true);
    if (finished) setTab("care");
  }

  function reopenChest() {
    setChestDismissed(false);
    setTab("quests");
  }

  const checkedIn =
    checkedInOnDay(mascotQuery.data?.lastCheckinAt, today) ||
    checkedInOnDay(streak.data?.last_check_in_date, today);
  const wallet = walletXu(shopQuery.data?.balance);
  const coinsKnown = shopQuery.isSuccess;
  const coinsLabel = coinsKnown && wallet != null ? formatGameCoins(wallet, locale) : "…";
  const coinsValue = coinsKnown && wallet != null ? wallet : null;
  const streakLabel = streak.isSuccess ? String(streak.data?.current_streak ?? 0) : "…";

  const wornIds = useMemo(() => {
    const ids = [view.loadout.outfit.id, view.loadout.hair.id];
    for (const item of view.loadout.accessories) {
      const shop = item.source === "shop" || view.shopItemIds.includes(item.id);
      if (accessoryUnlocked(item.id, view.glowLevel, shop)) ids.push(item.id);
    }
    return ids;
  }, [view]);

  const chestOpen =
    ready && (canChest || holdingChest) && !chestDismissed && !inSpa && tab !== "lobby" && tab !== "wardrobe";

  return (
    <>
    <BeDaGameView
      playerFigureHidden={figureDeferred}
      locale={locale}
      tab={tab}
      sky={skyPeriod(new Date())}
      coinsLabel={coinsLabel}
      coinsValue={coinsValue}
      chestReady={canChest || holdingChest}
      chestSession={claimSession ?? pendingChest ?? ""}
      streakLabel={streakLabel}
      soundOn={soundOn}
      quests={quests}
      careSteps={careSteps}
      routineData={routineQuery.data ?? null}
      routineLoading={routineQuery.isPending && routineQuery.data === undefined}
      routineLoadError={routineQuery.isError}
      skinProfile={skinProfileQuery.data ?? null}
      profileLoading={skinProfileQuery.isPending && skinProfileQuery.data === undefined}
      profileLoadError={skinProfileQuery.isError}
      onRetryRoutineLoads={retryRoutineSheetLoads}
      routineTickError={routineTickError}
      pendingRoutineStepIds={pendingRoutineSteps}
      routineCreateLoading={routineCreateLoading}
      routineCreateError={routineCreateError}
      routineSaveEditLoading={routineSaveEditLoading}
      routineSaveEditError={routineSaveEditError}
      skinTypeHint={skinTypeFromProfile(skinProfileQuery.data) ?? null}
      onCreateRoutine={createRoutineInGame}
      onSaveRoutineEdit={saveRoutineEdit}
      onToggleCareStep={toggleCareStep}
      onFinishCareSteps={finishCareSteps}
      bubbleKind={gameBubbleKind(quests)}
      chestOpen={chestOpen}
      friendCount={presence.count}
      selectedFriendId={selectedFriendId}
      toast={toast}
      wavingId={null}
      actors={presence.actors}
      you={presence.you}
      hall={presence.hall}
      hallCount={presence.count}
      hallCap={presence.cap}
      hallFull={presence.full}
      nextHall={presence.nextHall}
      lobbyLive={presence.live}
      lobbySampleHall={presence.sampleHall}
      lobbySpawnSettled={presence.spawnSettled}
      nicknameError={presence.nicknameError}
      onWalk={presence.walkTo}
      onNickname={presence.setNickname}
      onSwitchHall={presence.switchHall}
      onSwitchLeastFull={presence.switchLeastFull}
      hallCounts={presence.counts}
      hallPickerOpen={presence.hallPickerOpen}
      hallSwitching={presence.hallSwitching}
      hallSwitchBlocked={presence.hallSwitchBlocked}
      hallNotice={presence.hallNotice}
      onOpenHallPicker={presence.openHallPicker}
      onCloseHallPicker={presence.closeHallPicker}
      onDismissHallNotice={presence.dismissHallNotice}
      look={presented}
      wornIds={wornIds}
      hearts={
        pendingChest === "morning"
          ? day.morning.done
          : pendingChest === "evening"
            ? day.evening.done
            : day.morning.done + day.evening.done
      }
      wavedToday={waved}
      streakKept={(streak.data?.current_streak ?? 0) > 0 || checkedIn}
      giftTaken={!pendingChest && (claimedMorning || claimedEvening)}
      player={homeView}
      burst={burst}
      homeHref={localePath(locale, "/dashboard")}
      ai={mascotFeatureEnabled(user) ? ai : null}
      onCaroChallenge={caro.enabled ? challengeCaro : undefined}
      youCaroCrown={caro.status?.hasCaroCrown ?? false}
      missionRequest={missionRequest}
      lobbyFriendActions={(actor) => {
        if (!actor.isBot || !actor.persona || !isAiPersona(actor.persona)) return null;
        const persona = actor.persona;
        return (
          <BeDaLobbyAiInvite
            key={actor.id}
            persona={persona}
            name={actor.nickname || AI_PERSONA_NAMES[persona]}
            onInvited={(code) => {
              rememberSpaRoom(localStorage, code);
              setToast({ kind: "ai-invited", name: AI_PERSONA_NAMES[persona], code });
              playGameTing(soundRef.current);
            }}
            onOpenRoom={joinRoom}
          />
        );
      }}
      onTab={(next) => {
        if (inSpa) {
          leaveSpa(next);
          return;
        }
        onTab(next);
      }}
      onToggleSound={onToggleSound}
      spa={
        inSpa
          ? {
              code: code ?? "",
              count: code ? spaRoom.count : 1,
              onlineCount: code ? spaRoom.onlineCount : null,
              cap: spaRoom.cap,
              guests: code ? spaRoom.guests : [],
              notice: code ? spaRoom.notice : "bad-code",
              you: code ? spaRoom.you : null,
              youStreak: code ? spaRoom.youStreak : 0,
              youNickname: code ? spaRoom.youNickname : "",
              name: code ? spaRoom.roomName : "",
              daysLeft: code && spaRoom.endsAt ? remainingRoomDays(new Date(spaRoom.endsAt), new Date()) : null,
              lock: code ? spaRoom.conflict : null,
              entry: code ? spaRoom.entry : "room",
              aiBuddy: code ? spaRoom.aiBuddy : undefined,
              bubbles: spaRoom.bubbles,
              onAddBuddy: spaRoom.addBuddy,
              onRemoveBuddy: spaRoom.removeBuddy,
            }
          : null
      }
      youPose={spaRoom.youPose}
      together={inSpa ? together : null}
      tree={inSpa ? tree : null}
      onCreateRoom={() => void createRoom()}
      creatingRoom={creatingRoom}
      createProblem={createProblem}
      myRooms={myRooms}
      activeRoom={inSpa ? null : roomLock}
      onJoinRoom={joinRoom}
      lobbyInvites={inSpa ? null : presence.invites}
      lobbyBubbles={inSpa ? undefined : presence.bubbles}
      onSpaRetry={() => spaRoom.retry()}
      onSpaQuit={() => {
        void spaRoom.leaveMembership().finally(() => leaveSpa("care"));
      }}
      onPlantSeed={async (treeType) => {
        const created = await createSpaRoom(treeType);
        const next = normalizeRoomCode(created.code);
        if (!next) throw new Error("bad-room");
        rememberSpaRoom(localStorage, next);
        setMyRooms(readRememberedSpaRooms(localStorage));
        router.push(roomInvitePath(next));
      }}
      onLeaveSpa={() => leaveSpa("care")}
      onSpaLobby={() => leaveSpa("lobby")}
      onSpaWalk={spaRoom.walkTo}
      onSpaBoard={spaRoom.loadBoard}
      onSelectFriend={setSelectedFriendId}
      onFriendAction={onFriendAction}
      onClaim={onClaim}
      onChestClose={onChestClose}
      onReopenChest={reopenChest}
      wornLook={wornLook}
      closetAdmin={closetAdmin}
      ownedClipIds={ownedClipIds}
      introResetAdmin={closetAdmin}
      onIntroReset={() => router.push(introResetHref())}
      loiText={loiText}
      shopCloset={shopCloset}
      wardrobeClosetLoading={hasAuth && mascotQuery.isPending && mascotQuery.data === undefined}
      onOpenShop={() => setShopOpen(true)}
      shopSlot={
        shopOpen ? (
          <XuShopScreen
            locale={locale}
            gender={mascotQuery.data?.gender ?? null}
            player={view}
            onClose={() => setShopOpen(false)}
          />
        ) : null
      }
      onLook={(next, patch = {}) => {
        const saved = equippedGameLook(next, {
          admin: closetAdmin,
          ownedIds: new Set(ownedClipIds),
        });
        if (!saveGameLook(localStorage, saved)) {
          setToast({ kind: "wear-failed", name: "" });
          return false;
        }
        const clip = saved.clip && isTreeWearClip(saved.clip) ? saved.clip : null;
        const loadout = mascotQuery.data?.loadout;
        const hadTree = loadout?.accessories.some((item) => isTreeWearClip(item.id)) ?? false;
        // Nam's look never carries a clip, so his save leaves the server's clip alone.
        const gear = view.gender !== "male" && (clip || hadTree) ? { ...patch, treeClip: clip ?? "" } : patch;
        const dressed = loadout != null && gearChanged(loadout, patch);
        if (Object.keys(gear).length > 0) {
          void saveClosetGear(queryClient, gear).catch(() => {
            setToast({ kind: "wear-failed", name: "" });
          });
        }
        feedback();
        setLook(saved);
        setWornLook(saved);
        setToast({ kind: "worn", name: dressed ? "" : saved.outfit });
        pushLoiEvent("mac_do_moi");
        return true;
      }}
    />
    <CaroLayer
      caro={caro}
      me={{ gender: view.gender === "male" ? "male" : "female", look: presented }}
      locale={locale}
      onEarnXu={earnXu}
    />
    <BeDaGameOpening testId="beda-mascot-bridge" open={figureDeferred} gender={null} portal topmost />
    </>
  );
}
