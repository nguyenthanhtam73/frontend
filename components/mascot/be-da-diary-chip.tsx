"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Sparkles } from "lucide-react";

import { BeDaChipPopover } from "@/components/mascot/be-da-chip-popover";
import { BeDaFigure } from "@/components/mascot/be-da-figure";
import { usePathname } from "@/i18n/navigation";
import { apiGet } from "@/lib/api-client";
import { getAccessToken } from "@/lib/auth-token";
import { useBeDaView } from "@/lib/hooks/use-mascot";
import { useStreak } from "@/lib/hooks/use-streak";
import {
  CHIP_COLLAPSED_KEY,
  CHIP_LEVEL_UP_KEY,
  chestWaiting,
  chipBubble,
  chipClearance,
  chipMood,
  chipNotice,
  chipProgress,
  chipRoute,
  coversAny,
  pendingSteps,
  placePopover,
  readChipCollapsed,
  writeChipCollapsed,
  type ChipNotice,
} from "@/lib/mascot/diary-chip";
import { bubbleColour, bubbleFrameStyle } from "@/lib/mascot/game/bubble-colour";
import {
  DEFAULT_GAME_LOOK,
  GAME_LOOK_KEY,
  gameDress,
  readGameLook,
  type GameLook,
} from "@/lib/mascot/game/look";
import { chestClaimedSessions } from "@/lib/mascot/game/prefs";
import { gameRoomView } from "@/lib/mascot/game/room-view";
import { equippedGameLook } from "@/lib/mascot/game/wardrobe";
import { useLoiText, useOpenLoiLine } from "@/lib/mascot/use-loi-noi";
import { routineDayKey, sessionOpen } from "@/lib/routine/session-window";
import { routineTodayQueryKey } from "@/lib/routine/today-query";
import { useAuthStore } from "@/lib/stores/auth-store";
import type { RoutineDTO } from "@/lib/types/routine";

const BUBBLE_MS = 12_000;
const BUBBLE_REMINDER_MS = 90_000;
const TAP_MS = 600;
/** Controls and day calendars her speech bubble must not hide. */
const KEEP_CLEAR = "main :is(a, button, input, textarea, select, ol)";

function storedLook(admin: boolean): GameLook {
  if (typeof window === "undefined") return DEFAULT_GAME_LOOK;
  return equippedGameLook(readGameLook(localStorage), { admin });
}

function fieldFocused(): boolean {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) return false;
  return !!active.closest("input, textarea, select, [contenteditable='true']");
}

/** The save bar and the update toast, while they are fixed to the viewport. */
function bottomObstacles(): HTMLElement[] {
  return Array.from(document.querySelectorAll?.<HTMLElement>("[data-bottom-chrome], [data-bottom-banner]") ?? []);
}

function sheetOpen(): boolean {
  // Only a real modal covers the page. The install hint is a non-modal dialog
  // and must not hide Bé Da.
  return !!document.querySelector("[role='dialog'][aria-modal='true'], [role='alertdialog']");
}

/**
 * Floating Bé Da for the skin diary. She is fixed to the corner, so the
 * header lays out as if she were not there, and she steps aside for a modal.
 * She waits until the intro is seen: the invite card introduces her first.
 * Tapping her opens a small popover with today's progress.
 */
export function BeDaDiaryChip() {
  const t = useTranslations("mascot");
  const locale = useLocale();
  const route = chipRoute(usePathname());
  const { view, hidden, introDue, routineToday } = useBeDaView();
  const off = hidden || introDue;
  const streak = useStreak();
  const loiText = useLoiText();
  useOpenLoiLine({
    ready: !streak.isLoading && !off,
    missedDays: view.missedDays,
    streak: streak.data?.current_streak ?? null,
  });
  const user = useAuthStore((s) => s.user);
  const closetAdmin = user?.is_admin === true;
  const [look, setLook] = useState<GameLook>(DEFAULT_GAME_LOOK);
  const [claimed, setClaimed] = useState<{ morning: boolean; evening: boolean } | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [levelUpPending, setLevelUpPending] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [paused, setPaused] = useState(false);
  const [scrolling, setScrolling] = useState(false);
  const [open, setOpen] = useState(false);
  const [openedNotice, setOpenedNotice] = useState<ChipNotice | null>(null);
  const [tapped, setTapped] = useState(false);
  const [bubbleShown, setBubbleShown] = useState(true);
  const [popoverStyle, setPopoverStyle] = useState<CSSProperties>({});
  const [clearance, setClearance] = useState(0);
  const [crowded, setCrowded] = useState(false);
  const bubbleRef = useRef<HTMLSpanElement>(null);
  const chipRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const expandRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const bubbleTimer = useRef(0);
  const tapTimer = useRef(0);
  const focusNext = useRef<"toggle" | "expand" | null>(null);
  const id = useId();
  const popoverId = `${id}-popover`;
  const bubbleId = `${id}-bubble`;

  const room = gameRoomView(view);
  const dozing = room.mood === "sleepy";
  // The /routine editor already loads today and writes it to this key.
  const todayQuery = useQuery({
    queryKey: routineTodayQueryKey,
    queryFn: () => apiGet<RoutineDTO>("/api/v1/routines", { toastOnError: false }),
    enabled: !off && route !== "routine" && (!!user || !!getAccessToken()),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const progress = chipProgress(todayQuery.data, routineToday);
  const notice = chipNotice({ progress, chest: chestWaiting(progress, claimed), levelUp: levelUpPending });
  const bubble = chipBubble({ route, progress, dozing, morningOpen: sessionOpen("morning") });
  const line = loiText ?? t(bubble.key, { count: bubble.count });

  useEffect(() => {
    const read = () => {
      setLook(storedLook(closetAdmin));
      setClaimed(chestClaimedSessions(localStorage, routineDayKey()));
      setCollapsed(readChipCollapsed(localStorage));
    };
    read();
    const onStore = (event: StorageEvent) => {
      if (event.key != null && event.key !== GAME_LOOK_KEY && event.key !== CHIP_COLLAPSED_KEY) return;
      read();
    };
    const onHide = () => setPaused(document.hidden);
    onHide();
    window.addEventListener("focus", read);
    window.addEventListener("storage", onStore);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("focus", read);
      window.removeEventListener("storage", onStore);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [closetAdmin]);

  // `useBeDaView` acknowledges a level-up at once, so remember it until she is opened.
  const levelUpKey = `${CHIP_LEVEL_UP_KEY}:${user?.id ?? ""}`;
  useEffect(() => {
    if (view.levelUp) localStorage.setItem(levelUpKey, "1");
    setLevelUpPending(view.levelUp || localStorage.getItem(levelUpKey) === "1");
  }, [view.levelUp, levelUpKey]);

  useEffect(() => {
    if (off) return;
    const sync = () => {
      const next = fieldFocused() || sheetOpen();
      setQuiet(next);
      if (next) setOpen(false);
    };
    sync();
    document.addEventListener("focusin", sync);
    document.addEventListener("focusout", sync);
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["role"] });
    return () => {
      document.removeEventListener("focusin", sync);
      document.removeEventListener("focusout", sync);
      observer.disconnect();
    };
  }, [off]);

  useEffect(() => {
    if (off) return;
    const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => measure());
    function measure() {
      const obstacles = bottomObstacles().flatMap((element) => {
        sizes?.observe(element);
        const style = window.getComputedStyle(element);
        if (style.position !== "fixed") return [];
        const { left, right } = element.getBoundingClientRect();
        return [{ left, right, bottom: parseFloat(style.bottom) || 0, height: element.offsetHeight }];
      });
      const width = document.documentElement?.clientWidth ?? 0;
      const own = chipRef.current?.offsetWidth ?? 0;
      setClearance(chipClearance(obstacles, { left: width - own - 12, right: width }));
    }
    measure();
    const changes = new MutationObserver(measure);
    changes.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-save-stuck"],
    });
    window.addEventListener("resize", measure);
    return () => {
      changes.disconnect();
      sizes?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [off, collapsed]);

  useEffect(() => {
    if (off || open || collapsed) return;
    const check = () => {
      const box = bubbleRef.current?.getBoundingClientRect?.();
      if (!box) return;
      const kept = Array.from(document.querySelectorAll?.<HTMLElement>(KEEP_CLEAR) ?? [])
        .filter((element) => !chipRef.current?.contains(element))
        .map((element) => element.getBoundingClientRect());
      setCrowded(coversAny(box, kept));
    };
    check();
    // She shrinks while the page scrolls, so measure again once she is back to size.
    const settled = window.setTimeout(check, 400);
    const changes = new MutationObserver(check);
    changes.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", check);
    window.addEventListener("scroll", check, { passive: true });
    return () => {
      window.clearTimeout(settled);
      changes.disconnect();
      window.removeEventListener("resize", check);
      window.removeEventListener("scroll", check);
    };
  }, [off, open, collapsed, line, clearance, scrolling]);

  useEffect(() => {
    if (off) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduce.matches) return;
    const scrollingNow = { current: false };
    let timer = 0;
    const onScroll = () => {
      if (!scrollingNow.current) {
        scrollingNow.current = true;
        setScrolling(true);
      }
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        scrollingNow.current = false;
        setScrolling(false);
      }, 1000);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(timer);
    };
  }, [off]);

  const peekBubble = useCallback(() => {
    setBubbleShown(true);
    window.clearTimeout(bubbleTimer.current);
    bubbleTimer.current = window.setTimeout(() => setBubbleShown(false), BUBBLE_MS);
  }, []);

  useEffect(() => {
    if (off || open || collapsed) return;
    peekBubble();
    return () => window.clearTimeout(bubbleTimer.current);
  }, [off, open, collapsed, route, line, peekBubble]);

  useEffect(() => {
    if (off || open || collapsed || !notice) return;
    const reminder = window.setInterval(peekBubble, BUBBLE_REMINDER_MS);
    return () => window.clearInterval(reminder);
  }, [off, open, collapsed, notice, peekBubble]);

  useEffect(() => () => window.clearTimeout(tapTimer.current), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      focusNext.current = "toggle";
      setOpen(false);
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (popoverRef.current?.contains(target) || chipRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) {
      setPopoverStyle({});
      return;
    }
    const place = () => {
      const anchor = toggleRef.current;
      const popover = popoverRef.current;
      if (!anchor?.getBoundingClientRect || !popover) return;
      const { top, left } = placePopover(
        anchor.getBoundingClientRect(),
        { width: popover.offsetWidth, height: popover.offsetHeight },
        { width: document.documentElement.clientWidth, height: window.innerHeight },
      );
      setPopoverStyle({ top, left, right: "auto", bottom: "auto" });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, { passive: true });
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place);
    };
  }, [open, openedNotice, line, clearance]);

  useEffect(() => {
    if (open) popoverRef.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!focusNext.current) return;
    const target = focusNext.current === "toggle" ? toggleRef.current : expandRef.current;
    focusNext.current = null;
    target?.focus({ preventScroll: true });
  }, [open, collapsed]);

  if (off) return null;

  function toggle() {
    if (quiet) return;
    setTapped(true);
    window.clearTimeout(tapTimer.current);
    tapTimer.current = window.setTimeout(() => setTapped(false), TAP_MS);
    if (open) {
      setOpen(false);
      return;
    }
    setOpenedNotice(notice);
    setOpen(true);
    if (levelUpPending) {
      localStorage.removeItem(levelUpKey);
      setLevelUpPending(false);
    }
  }

  function setFolded(next: boolean) {
    writeChipCollapsed(localStorage, next);
    focusNext.current = next ? "expand" : "toggle";
    setOpen(false);
    setCollapsed(next);
  }

  const noticeText = notice ? t(`chip.notice.${notice}`, { count: pendingSteps(progress) }) : "";
  const dot = notice ? <span className="be-da-chip-dot" data-testid="be-da-chip-dot" data-notice={notice} aria-hidden /> : null;

  return (
    <>
      <div
        ref={chipRef}
        data-testid="be-da-diary-chip"
        data-quiet={quiet ? "true" : "false"}
        data-scrolling={scrolling ? "true" : "false"}
        data-collapsed={collapsed ? "true" : "false"}
        style={{ "--be-da-clearance": `${clearance}px` } as CSSProperties}
        aria-hidden={quiet ? true : undefined}
        className={[
          "be-da-diary-chip",
          collapsed ? "is-collapsed" : "",
          quiet ? "is-quiet" : "",
          dozing ? "is-dozing" : "",
          paused ? "is-paused" : "",
          scrolling && !open && !collapsed ? "is-scrolling" : "",
          tapped ? "is-tapped" : "",
        ].filter(Boolean).join(" ")}
      >
        {collapsed ? (
          <button
            ref={expandRef}
            type="button"
            data-testid="be-da-chip-expand"
            className="be-da-chip-tab"
            aria-label={notice ? `${t("chip.expand")}. ${noticeText}` : t("chip.expand")}
            tabIndex={quiet ? -1 : 0}
            onClick={() => setFolded(false)}
          >
            <Sparkles className="size-4" aria-hidden />
            {dot}
          </button>
        ) : (
          <>
            {open ? null : (
              <span
                ref={bubbleRef}
                id={bubbleId}
                className="be-da-diary-bubble"
                data-testid="be-da-chip-bubble"
                data-shown={bubbleShown && !crowded ? "true" : "false"}
                data-bubble={bubbleColour(room.loadout.bubble)?.id}
                style={bubbleFrameStyle(room.loadout.bubble)}
              >
                <span className="be-da-diary-bubble-text">{line}</span>
              </span>
            )}
            <button
              ref={toggleRef}
              type="button"
              data-testid="be-da-chip-toggle"
              className="be-da-chip-toggle"
              aria-label={notice ? `${t("chip.toggle")}. ${noticeText}` : t("chip.toggle")}
              aria-haspopup="dialog"
              aria-expanded={open}
              aria-controls={open ? popoverId : undefined}
              aria-describedby={open ? undefined : bubbleId}
              tabIndex={quiet ? -1 : 0}
              onClick={toggle}
              onPointerEnter={peekBubble}
              onFocus={peekBubble}
            >
              <span className="be-da-chip-pedestal" aria-hidden />
              <span className="be-da-chip-body">
                <span className="be-da-chip-bob">
                  <BeDaFigure view={room} locale={locale} dress={gameDress(look)} className="w-full" />
                </span>
              </span>
              {dozing ? (
                <span className="be-da-chip-zzz" data-testid="be-da-chip-zzz" aria-hidden>
                  <i>z</i>
                  <i>z</i>
                  <i>Z</i>
                </span>
              ) : null}
              <span className="be-da-chip-sparks" aria-hidden>
                <i />
                <i />
                <i />
                <i />
              </span>
              {dot}
            </button>
          </>
        )}
      </div>
      {open && !collapsed ? (
        <BeDaChipPopover
          ref={popoverRef}
          id={popoverId}
          mood={chipMood(room.mood)}
          line={room.useServerLine ? room.serverLine : t(`lines.${room.lineKey}`)}
          notice={openedNotice}
          progress={progress}
          style={popoverStyle}
          onClose={() => {
            focusNext.current = "toggle";
            setOpen(false);
          }}
          onCollapse={() => setFolded(true)}
        />
      ) : null}
    </>
  );
}
