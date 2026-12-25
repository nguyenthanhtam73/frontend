"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

import { BeDaFigure } from "@/components/mascot/be-da-figure";
import { bubbleColour, bubbleFrameStyle } from "@/lib/mascot/game/bubble-colour";
import { useRouter } from "@/i18n/navigation";
import { gameRoomView } from "@/lib/mascot/game/room-view";
import {
  DEFAULT_GAME_LOOK,
  GAME_LOOK_KEY,
  gameDress,
  readGameLook,
  type GameLook,
} from "@/lib/mascot/game/look";
import { equippedGameLook } from "@/lib/mascot/game/wardrobe";
import { useBeDaView } from "@/lib/hooks/use-mascot";
import { useStreak } from "@/lib/hooks/use-streak";
import { useLoiText, useOpenLoiLine } from "@/lib/mascot/use-loi-noi";
import { useAuthStore } from "@/lib/stores/auth-store";

function storedLook(admin: boolean): GameLook {
  if (typeof window === "undefined") return DEFAULT_GAME_LOOK;
  return equippedGameLook(readGameLook(localStorage), { admin });
}

function fieldFocused(): boolean {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement)) return false;
  return !!active.closest("input, textarea, select, [contenteditable='true']");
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
 */
export function BeDaDiaryChip() {
  const t = useTranslations("mascot");
  const locale = useLocale();
  const router = useRouter();
  const { view, hidden, introDue } = useBeDaView();
  const off = hidden || introDue;
  const streak = useStreak();
  const loiText = useLoiText();
  useOpenLoiLine({
    ready: !streak.isLoading && !off,
    missedDays: view.missedDays,
    streak: streak.data?.current_streak ?? null,
  });
  const closetAdmin = useAuthStore((s) => s.user?.is_admin === true);
  const [look, setLook] = useState<GameLook>(DEFAULT_GAME_LOOK);
  const [quiet, setQuiet] = useState(false);
  const [paused, setPaused] = useState(false);
  const [scrolling, setScrolling] = useState(false);
  const room = gameRoomView(view);
  const dozing = room.mood === "sleepy";

  useEffect(() => {
    const read = () => setLook(storedLook(closetAdmin));
    read();
    const onStore = (event: StorageEvent) => {
      if (event.key != null && event.key !== GAME_LOOK_KEY) return;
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

  useEffect(() => {
    if (off) return;
    const sync = () => setQuiet(fieldFocused() || sheetOpen());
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

  if (off) return null;

  return (
    <button
      type="button"
      data-testid="be-da-diary-chip"
      data-quiet={quiet ? "true" : "false"}
      data-scrolling={scrolling ? "true" : "false"}
      aria-label={t("homeAria")}
      aria-hidden={quiet ? true : undefined}
      tabIndex={quiet ? -1 : 0}
      onClick={() => {
        if (quiet) return;
        router.push("/be-da");
      }}
      className={[
        "be-da-diary-chip",
        quiet ? "is-quiet" : "",
        dozing ? "is-dozing" : "",
        paused ? "is-paused" : "",
        scrolling ? "is-scrolling" : "",
      ].filter(Boolean).join(" ")}
    >
      {dozing ? null : (
        <span
          className="be-da-diary-bubble"
          data-bubble={bubbleColour(room.loadout.bubble)?.id}
          style={bubbleFrameStyle(room.loadout.bubble)}
        >
          {loiText ?? t("diaryHello")}
        </span>
      )}
      <span className="be-da-chip-wave">
        <BeDaFigure view={room} locale={locale} dress={gameDress(look)} className="w-full" />
      </span>
    </button>
  );
}
