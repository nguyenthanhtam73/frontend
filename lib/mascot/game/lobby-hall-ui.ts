import type { LobbyCount, LobbyServerMessage } from "@/lib/mascot/game/lobby-live";
import { switchCooldownSeconds } from "@/lib/mascot/game/lobby-live";

export type HallNoticeKind = "cooldown" | "lobby_full" | "invalid_lobby";

export type HallNotice = {
  kind: HallNoticeKind;
  seconds?: number;
  cap?: number;
};

export type HallSwitchUi = {
  switching: boolean;
  cooldownUntil: number;
  notice: HallNotice | null;
  pickerOpen: boolean;
};

export function initialHallSwitchUi(): HallSwitchUi {
  return { switching: false, cooldownUntil: 0, notice: null, pickerOpen: false };
}

export function hallSwitchBlocked(ui: HallSwitchUi, now: number): boolean {
  return ui.switching || ui.cooldownUntil > now;
}

export function beginHallSwitch(ui: HallSwitchUi): HallSwitchUi {
  if (ui.switching) return ui;
  return { ...ui, switching: true, notice: null };
}

export function setHallPickerOpen(ui: HallSwitchUi, open: boolean): HallSwitchUi {
  return { ...ui, pickerOpen: open };
}

export function applyHallSwitchMessage(ui: HallSwitchUi, message: LobbyServerMessage, now: number): HallSwitchUi {
  if (message.op === "hello") {
    const next: HallSwitchUi = {
      ...ui,
      switching: false,
      notice: null,
      pickerOpen: false,
    };
    return next;
  }
  if (message.op === "lobby_full") {
    return {
      ...ui,
      switching: false,
      notice: { kind: "lobby_full", cap: message.cap },
    };
  }
  if (message.op === "error") {
    if (message.code === "switch_cooldown") {
      const seconds = switchCooldownSeconds(message.retry_after_ms);
      const wait = message.retry_after_ms ?? seconds * 1000;
      return {
        ...ui,
        switching: false,
        cooldownUntil: Math.max(ui.cooldownUntil, now + wait),
        notice: { kind: "cooldown", seconds },
      };
    }
    if (message.code === "invalid_lobby") {
      return {
        ...ui,
        switching: false,
        notice: { kind: "invalid_lobby" },
      };
    }
  }
  return ui;
}

/** Keeps only halls present in `primary`; merges row fields over `fallback` per lobby. */
export function mergeHallCounts(primary: readonly LobbyCount[], fallback: readonly LobbyCount[]): LobbyCount[] {
  const prev = new Map(fallback.map((row) => [row.lobby, row]));
  return primary
    .map((row) => {
      const old = prev.get(row.lobby);
      return old ? { ...old, ...row } : { ...row };
    })
    .sort((a, b) => a.lobby - b.lobby);
}