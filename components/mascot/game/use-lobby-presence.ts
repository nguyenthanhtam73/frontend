"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { useLobbyInvites } from "@/components/mascot/game/use-lobby-invites";
import { useSpeechBubbles } from "@/components/mascot/game/use-speech-bubbles";
import { apiBaseUrl } from "@/lib/api";
import { apiGet } from "@/lib/api-client";
import { ensureFreshAccessToken, getAccessToken } from "@/lib/auth-token";
import type { AuthUser } from "@/lib/stores/auth-store";
import type { CaroEvent } from "@/lib/mascot/game/caro";
import { clampLobbyPoint, LOBBY_PLAYER_SPOT, lobbyYouArrival } from "@/lib/mascot/game/lobby";
import { lobbyLocalSpawnSettled } from "@/lib/mascot/game/lobby-spawn-settle";
import type { GameLook, GamePose } from "@/lib/mascot/game/look";
import {
  LOBBY_HALLS_PATH,
  LOBBY_NICKNAME_KEY,
  applyLobbyMessage,
  clearLobbyAccessCookie,
  emptyHall,
  encodeLobbyFrame,
  hallIsFull,
  hallOccupancy,
  isSessionId,
  lobbyAccessCookie,
  lobbyActors,
  lobbyCookieMaxAge,
  lobbyCookiePlan,
  defaultLobbyNickname,
  resolveLobbyNickname,
  lobbyCoord,
  lobbyPose,
  lobbySocketUrl,
  nextOpenHall,
  normalizeNickname,
  parseLobbyHallsBody,
  type HallSnapshot,
  type LobbyClientFrame,
  type LobbyFacing,
  type LobbyFriendship,
  type LobbyGift,
  type LobbyServerMessage,
} from "@/lib/mascot/game/lobby-live";
import {
  applyHallSwitchMessage,
  beginHallSwitch,
  hallSwitchBlocked,
  initialHallSwitchUi,
  mergeHallCounts,
  setHallPickerOpen,
  type HallSwitchUi,
} from "@/lib/mascot/game/lobby-hall-ui";
import { LobbyConnection, type LobbySocketLike } from "@/lib/mascot/game/lobby-socket";

const LEGACY_LOBBY_HIDE_KEY = "beda-lobby-hide";
const LEGACY_SPA_HIDE_KEY = "beda-spa-hide";

export type LobbyYou = {
  x: number;
  y: number;
  facing: LobbyFacing;
  pose: GamePose | null;
  nickname: string;
};

export type LobbyEmoteKind = "wave" | "heart" | "outfit" | "cheer" | "poke";

/**
 * Sample visitors until the shared hall answers. If the access cookie cannot
 * reach the API host, or the socket never opens, the sample hall stays.
 * The token is never added to the WebSocket URL.
 */
export function useLobbyPresence(options: {
  active: boolean;
  look: GameLook;
  gender?: "female" | "male";
  /** When false, delay the live socket until mascot gender is known. */
  genderReady?: boolean;
  user?: AuthUser | null;
  onRemoteEmote?: (toast: { name: string; kind: LobbyEmoteKind }) => void;
  /** A companion answered you. Its speech bubble is already on screen. */
  onBotReply?: () => void;
  /** Today's companion xu arrived. */
  onGift?: (gift: LobbyGift) => void;
  onFriendship?: (friendship: LobbyFriendship) => void;
  /** An accepted invite seated us in this room. Uses the normal room entry. */
  onEnterRoom?: (code: string) => void;
  /** A `caro_*` frame for this player. */
  onCaro?: (event: CaroEvent) => void;
}) {
  const { active, look, gender, genderReady = true, user, onRemoteEmote, onBotReply, onGift, onFriendship, onEnterRoom, onCaro } = options;
  const [hall, setHall] = useState<HallSnapshot>(emptyHall);
  const [live, setLive] = useState(false);
  const [nickname, setNicknameState] = useState(() => readPresenceNickname(user));
  const [nicknameError, setNicknameError] = useState(false);
  const [poses, setPoses] = useState<Record<string, GamePose | null>>({});
  const [hallUi, setHallUi] = useState<HallSwitchUi>(initialHallSwitchUi);
  const [clock, setClock] = useState(() => Date.now());
  const [helloSeen, setHelloSeen] = useState(false);
  const [tokenFailed, setTokenFailed] = useState(false);
  const [you, setYou] = useState<LobbyYou>(() => ({
    x: LOBBY_PLAYER_SPOT.x,
    y: LOBBY_PLAYER_SPOT.y,
    facing: "right",
    pose: null,
    nickname,
  }));

  const lookRef = useRef(look);
  const genderRef = useRef(gender);
  genderRef.current = gender;
  const youRef = useRef(you);
  const nickRef = useRef(nickname);
  const hallRef = useRef(hall);
  const liveRef = useRef(live);
  const lobbyRef = useRef(0);
  const sessionRef = useRef<string | null>(null);
  const connRef = useRef<LobbyConnection | null>(null);
  const remoteRef = useRef(onRemoteEmote);
  const botReplyRef = useRef(onBotReply);
  const giftRef = useRef(onGift);
  const friendshipRef = useRef(onFriendship);
  const caroRef = useRef(onCaro);
  caroRef.current = onCaro;
  const speech = useSpeechBubbles();
  const { say, drop: dropSpeech, clear: clearSpeech } = speech;
  const sentLook = useRef("");
  const hallKeyRef = useRef("");
  const invites = useLobbyInvites({
    send: (frame) => connRef.current?.send(frame),
    onEnterRoom,
  });
  const { receive: receiveInvite, reset: resetInvites } = invites;
  lookRef.current = look;
  youRef.current = you;
  nickRef.current = nickname;
  hallRef.current = hall;
  liveRef.current = live;
  remoteRef.current = onRemoteEmote;
  botReplyRef.current = onBotReply;
  giftRef.current = onGift;
  friendshipRef.current = onFriendship;

  const wantsLive =
    active &&
    genderReady &&
    (typeof window !== "undefined" ? readCookiePlan()?.ok === true : false);
  const expectingLive = wantsLive && !tokenFailed;
  const sampleHall = active && genderReady && !expectingLive;

  useEffect(() => {
    setTokenFailed(false);
  }, [active, genderReady, wantsLive]);

  useEffect(() => {
    const next = readPresenceNickname(user);
    setNicknameState(next);
    nickRef.current = next;
    setYou((prev) => (prev.nickname === next ? prev : { ...prev, nickname: next }));
  }, [user?.display_name, user?.username, user?.id]);

  function currentJoin(): LobbyClientFrame {
    const here = youRef.current;
    const worn = lookRef.current;
    return {
      op: "join",
      nickname: nickRef.current,
      outfit: worn.outfit,
      hair: worn.hair,
      accessory: worn.clip ?? "",
      ...(genderRef.current === "male" ? { gender: "male" as const } : {}),
      x: here.x,
      y: here.y,
      facing: here.facing,
      action: "idle",
      lobby: lobbyRef.current > 0 ? lobbyRef.current : undefined,
    };
  }

  useEffect(() => {
    try {
      sessionStorage.removeItem(LEGACY_LOBBY_HIDE_KEY);
      sessionStorage.removeItem(LEGACY_SPA_HIDE_KEY);
    } catch {
      /* storage unavailable */
    }
  }, []);

  useEffect(() => {
    if (!active || !genderReady) {
      connRef.current?.stop();
      connRef.current = null;
      setLive(false);
      clearSpeech();
      if (!active) {
        setHallUi(initialHallSwitchUi());
        setHelloSeen(false);
        setYou((prev) =>
          prev.x === LOBBY_PLAYER_SPOT.x && prev.y === LOBBY_PLAYER_SPOT.y
            ? prev
            : { ...prev, x: LOBBY_PLAYER_SPOT.x, y: LOBBY_PLAYER_SPOT.y, pose: null },
        );
      }
      return;
    }
    const plan = readCookiePlan();
    if (!plan || !plan.ok) return;
    setHelloSeen(false);
    let cancelled = false;

    const handle = (message: LobbyServerMessage) => {
      if (message.op === "error" && message.code === "nickname_rejected") {
        setNicknameError(true);
        return;
      }
      if (message.op === "caro") {
        caroRef.current?.(message.event);
        return;
      }
      if (message.op === "ai_friendship") {
        friendshipRef.current?.(message);
        return;
      }
      if (message.op === "ai_gift") {
        giftRef.current?.(message);
        return;
      }
      if (message.op === "tick") {
        const known = [...hallRef.current.people, ...message.upserts];
        for (const id of message.left) dropSpeech(id);
        for (const event of message.events) {
          if (event.op === "join" || event.op === "leave") continue;
          if (!event.from || event.from === sessionRef.current) continue;
          const person = known.find((item) => item.id === event.from);
          if (!person) continue;
          showPose(event.from, lobbyPose(event.op) ?? "wave");
          if (person.isBot) {
            if (event.message) say(event.from, event.message);
            if (event.target && event.target === sessionRef.current) botReplyRef.current?.();
            continue;
          }
          remoteRef.current?.({
            name: person.nickname,
            kind: event.op === "compliment" ? "outfit" : event.op,
          });
        }
      }
      if (message.op === "hello") {
        const hallKey = `${message.sessionId}:${message.lobby}`;
        if (hallKeyRef.current && hallKeyRef.current !== hallKey) {
          resetInvites();
          clearSpeech();
        }
        hallKeyRef.current = hallKey;
        sessionRef.current = message.sessionId;
        lobbyRef.current = message.lobby;
        setNicknameError(false);
        setHelloSeen(true);
        const here = youRef.current;
        const feet = lobbyYouArrival(message.sessionId, here, message.people);
        if (feet.x !== here.x || feet.y !== here.y) {
          const next = { ...here, x: feet.x, y: feet.y };
          youRef.current = next;
          setYou(next);
          const self = message.people.find((person) => person.id === message.sessionId);
          const already =
            self != null && Math.abs(self.x - feet.x) < 5e-5 && Math.abs(self.y - feet.y) < 5e-5;
          if (!already) {
            connRef.current?.send({
              op: "move-to",
              x: feet.x,
              y: feet.y,
              facing: here.facing,
              action: "idle",
            });
          }
        }
      }
      if (message.op === "bye" || message.op === "replaced") {
        sessionRef.current = null;
        lobbyRef.current = 0;
      }
      receiveInvite(message);
      setHall((prev) => applyLobbyMessage(prev, message));
      setHallUi((prev) => applyHallSwitchMessage(prev, message, Date.now()));
    };

    void (async () => {
      const token = (await ensureFreshAccessToken(apiBaseUrl)) ?? getAccessToken();
      if (cancelled) return;
      if (!token) {
        setTokenFailed(true);
        return;
      }
      document.cookie = lobbyAccessCookie(token, plan, lobbyCookieMaxAge(token, Date.now()));
      sentLook.current = JSON.stringify(lookRef.current);
      const connection = new LobbyConnection({
        url: lobbySocketUrl(apiBaseUrl),
        now: () => Date.now(),
        connect: (url) => new WebSocket(url) as unknown as LobbySocketLike,
        setTimer: (fn, ms) => window.setTimeout(fn, ms),
        clearTimer: (id) => window.clearTimeout(id),
        onMessage: (message) => {
          if (!cancelled) handle(message);
        },
        onStatus: (status) => {
          if (cancelled) return;
          setLive(status === "live");
          if (status !== "live") {
            resetInvites();
            clearSpeech();
          }
        },
      });
      connRef.current = connection;
      connection.start(() => encodeLobbyFrame(currentJoin()));
    })();

    return () => {
      cancelled = true;
      connRef.current?.stop();
      connRef.current = null;
      document.cookie = clearLobbyAccessCookie(plan);
      setLive(false);
      hallKeyRef.current = "";
      resetInvites();
      clearSpeech();
    };
  }, [active, genderReady, receiveInvite, resetInvites, say, dropSpeech, clearSpeech]);

  useEffect(() => {
    if (hallUi.cooldownUntil <= clock) return;
    const wait = hallUi.cooldownUntil - Date.now() + 25;
    const id = window.setTimeout(() => setClock(Date.now()), Math.max(0, wait));
    return () => window.clearTimeout(id);
  }, [hallUi.cooldownUntil, clock]);

  useEffect(() => {
    if (!live) return;
    const key = JSON.stringify(look);
    if (sentLook.current === key) return;
    sentLook.current = key;
    connRef.current?.send(currentJoin());
  }, [look, live]);

  function showPose(id: string, pose: GamePose) {
    setPoses((prev) => ({ ...prev, [id]: pose }));
    window.setTimeout(() => {
      setPoses((prev) => {
        if (!(id in prev)) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }, 1400);
  }

  const actors = useMemo(
    () =>
      lobbyActors({
        live,
        people: hall.people,
        selfId: hall.sessionId,
        hidden: new Set(),
        poses,
      }),
    [live, hall.people, hall.sessionId, poses],
  );
  const occupancy = hallOccupancy(hall, live, actors.length + 1);
  const spawnSettled = useMemo(
    () => lobbyLocalSpawnSettled({ expectingLive, live, x: you.x, y: you.y, helloSeen }),
    [expectingLive, live, you.x, you.y, helloSeen],
  );

  function setNickname(raw: string): boolean {
    const next = normalizeNickname(raw);
    if (!next) {
      setNicknameError(true);
      return false;
    }
    setNicknameError(false);
    nickRef.current = next;
    setNicknameState(next);
    setYou((prev) => {
      const updated = { ...prev, nickname: next };
      youRef.current = updated;
      return updated;
    });
    try {
      localStorage.setItem(LOBBY_NICKNAME_KEY, next);
    } catch {
      /* ignore */
    }
    connRef.current?.send(currentJoin());
    return true;
  }

  function walkTo(x: number, y: number, pace: "walk" | "idle" = "walk") {
    const prev = youRef.current;
    const feet = clampLobbyPoint(x, y);
    const nx = lobbyCoord(feet.x);
    const ny = lobbyCoord(feet.y);
    const facing: LobbyFacing = nx < prev.x - 0.004 ? "left" : nx > prev.x + 0.004 ? "right" : prev.facing;
    const next = { ...prev, x: nx, y: ny, facing };
    youRef.current = next;
    // The feet are drawn from the local walker. Publishing every step re-renders the whole room.
    if (pace === "idle" || facing !== prev.facing) setYou(next);
    if (!liveRef.current) return;
    connRef.current?.send({
      op: "move-to",
      x: nx,
      y: ny,
      facing,
      action: pace === "idle" ? "idle" : "walk",
    });
  }

  function emote(actor: { id: string; sample: boolean; isBot?: boolean }, kind: LobbyEmoteKind) {
    const botOnly = kind === "cheer" || kind === "poke";
    if (botOnly && !actor.isBot) return;
    const pose: GamePose = kind === "wave" ? "wave" : kind === "poke" ? "poke" : "cheer";
    showPose(actor.id, pose);
    const nextYou = { ...youRef.current, pose };
    youRef.current = nextYou;
    setYou(nextYou);
    window.setTimeout(() => {
      setYou((current) => ({ ...current, pose: null }));
      youRef.current = { ...youRef.current, pose: null };
    }, 1400);
    if (actor.sample || !liveRef.current || !isSessionId(actor.id)) return;
    if (kind === "outfit") connRef.current?.send({ op: "compliment", target: actor.id });
    else connRef.current?.send({ op: kind, target: actor.id });
    window.setTimeout(() => {
      if (!liveRef.current) return;
      const here = youRef.current;
      connRef.current?.send({ op: "move-to", x: here.x, y: here.y, facing: here.facing, action: "idle" });
    }, 1400);
  }

  function switchHall(lobby: number) {
    if (lobby < 1 || hallSwitchBlocked(hallUi, Date.now())) return;
    lobbyRef.current = lobby;
    setHelloSeen(false);
    setHallUi((prev) => beginHallSwitch(prev));
    connRef.current?.send({ op: "switch", lobby });
  }

  function switchLeastFull() {
    if (hallSwitchBlocked(hallUi, Date.now())) return;
    setHelloSeen(false);
    setHallUi((prev) => beginHallSwitch(prev));
    connRef.current?.send({ op: "switch", mode: "least_full" });
  }

  async function refreshHallCounts() {
    const token = (await ensureFreshAccessToken(apiBaseUrl)) ?? getAccessToken();
    if (!token) return;
    try {
      const body = await apiGet<unknown>(LOBBY_HALLS_PATH, { toastOnError: false });
      const halls = parseLobbyHallsBody(body);
      if (halls.length === 0) return;
      setHall((prev) => ({ ...prev, counts: mergeHallCounts(halls, prev.counts) }));
    } catch {
      /* REST list is optional when WS counts are live */
    }
  }

  function openHallPicker() {
    setHallUi((prev) => setHallPickerOpen(prev, true));
    void refreshHallCounts();
  }

  function closeHallPicker() {
    setHallUi((prev) => setHallPickerOpen(prev, false));
  }

  function dismissHallNotice() {
    setHallUi((prev) => ({ ...prev, notice: null }));
  }

  return {
    live,
    expectingLive,
    sampleHall,
    spawnSettled,
    hall: occupancy.lobby,
    count: occupancy.count,
    cap: occupancy.cap,
    counts: hall.counts,
    full: hallIsFull(hall, live),
    nextHall: nextOpenHall(hall, live),
    hallPickerOpen: hallUi.pickerOpen,
    hallSwitching: hallUi.switching,
    hallSwitchBlocked: hallSwitchBlocked(hallUi, clock),
    hallNotice: hallUi.notice,
    actors,
    you: { ...you, nickname },
    nicknameError,
    setNickname,
    walkTo,
    emote,
    switchHall,
    switchLeastFull,
    openHallPicker,
    closeHallPicker,
    dismissHallNotice,
    refreshHallCounts,
    invites: invites.panel,
    bubbles: speech.bubbles,
  };
}

/** Generated once and stored on the device. Not the profile display name. */
let storageFallback: string | null = null;

function readPresenceNickname(user?: AuthUser | null): string {
  if (typeof window === "undefined") return defaultLobbyNickname(() => 0.48211);
  try {
    return resolveLobbyNickname(localStorage, user);
  } catch {
    storageFallback ??= defaultLobbyNickname();
    return storageFallback;
  }
}

function readCookiePlan() {
  if (typeof window === "undefined") return null;
  try {
    const apiHost = new URL(apiBaseUrl.includes("://") ? apiBaseUrl : `http://${apiBaseUrl}`).hostname;
    return lobbyCookiePlan(window.location.hostname, window.location.protocol, apiHost);
  } catch {
    return null;
  }
}
