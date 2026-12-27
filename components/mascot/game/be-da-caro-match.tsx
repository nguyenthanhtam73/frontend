"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { CaroBoard, CaroPiece } from "@/components/mascot/game/be-da-caro-board";
import { CaroResultOverlay } from "@/components/mascot/game/be-da-caro-result";
import { CaroAvatar, useCountdown } from "@/components/mascot/game/be-da-caro-parts";
import type { CaroAppearance, CaroController } from "@/components/mascot/game/use-caro";
import { caroOpponent, type CaroMatch, type CaroStone } from "@/lib/mascot/game/caro";

export const CARO_TWO_TAP_KEY = "beda-caro-two-tap";
const CHATS = ["nice", "cry", "again"] as const;
type Chat = (typeof CHATS)[number];
const URGENT_MS = 5000;
const RING = 2 * Math.PI * 30;

export function CaroMatchScreen({
  caro,
  match,
  me,
  locale,
}: {
  caro: CaroController;
  match: CaroMatch;
  me: CaroAppearance;
  locale: string;
}) {
  const t = useTranslations("mascot");
  const opponent = caroOpponent(match);
  const theirs = caro.appearance(opponent);
  const active = match.status === "active";
  const myTurn = active && match.turn === match.you;
  const left = useCountdown(active ? match.deadlineAt : null);
  const seconds = Math.ceil(left / 1000);
  const boss = match.isBossMatch;

  const [rulesOpen, setRulesOpen] = useState(false);
  const [twoTap, setTwoTap] = useState(false);
  const [asking, setAsking] = useState(false);
  const [resultHidden, setResultHidden] = useState(false);
  const [mine, setMine] = useState<Chat | null>(null);
  const [reply, setReply] = useState<Chat | null>(null);
  const chatTimers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    try {
      setTwoTap(localStorage.getItem(CARO_TWO_TAP_KEY) === "1");
    } catch {
      /* storage unavailable */
    }
  }, []);
  useEffect(() => {
    setAsking(false);
    setResultHidden(false);
  }, [match.matchId, match.status]);
  useEffect(() => () => chatTimers.current.forEach(clearTimeout), []);
  useEffect(() => {
    if (!rulesOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setRulesOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rulesOpen]);

  const toggleTwoTap = () => {
    const next = !twoTap;
    setTwoTap(next);
    try {
      localStorage.setItem(CARO_TWO_TAP_KEY, next ? "1" : "0");
    } catch {
      /* storage unavailable */
    }
  };

  // Chips are bubbles on this screen. The caro contract has no chat frame.
  const chat = (value: Chat) => {
    chatTimers.current.forEach(clearTimeout);
    setMine(value);
    setReply(null);
    chatTimers.current = [setTimeout(() => setMine(null), 2600)];
    if (opponent.kind === "ai") {
      chatTimers.current.push(setTimeout(() => setReply(value), 800));
      chatTimers.current.push(setTimeout(() => setReply(null), 3200));
    }
  };

  const move = caro.move;
  const place = useCallback((row: number, col: number) => void move(row, col), [move]);

  const status = !active
    ? t("game.caro.match.over")
    : myTurn
      ? t("game.caro.match.turnYou", { seconds })
      : match.deadlineAt == null
        ? t("game.caro.match.thinking", { name: opponent.nickname })
        : t("game.caro.match.turnOther", { name: opponent.nickname, seconds });
  const warned = active && match.timeoutWarning && match.timeoutPlayer === match.you;

  return (
    <div
      className={boss ? "beda-caro-screen is-boss" : "beda-caro-screen"}
      role="dialog"
      aria-modal="true"
      aria-label={t("game.caro.match.title")}
      data-testid="beda-caro-match"
      data-status={match.status}
    >
      {boss ? (
        <div className="beda-caro-flash" key={match.matchId} data-testid="beda-caro-boss-flash" aria-hidden>
          <span>{t("game.caro.boss.flash")}</span>
        </div>
      ) : null}
      <div className="beda-caro-column">
        <header className="beda-caro-head">
          <button
            type="button"
            className="beda-caro-round"
            data-testid="beda-caro-minimize"
            aria-label={t("game.caro.match.minimize")}
            onClick={() => (active ? caro.minimize(true) : caro.dismiss())}
          >
            <svg viewBox="0 0 24 24" aria-hidden>
              <path d="M6 9 l6 6 l6 -6" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <p className="beda-caro-head-title">{t("game.caro.match.title")}</p>
          <button
            type="button"
            className="beda-caro-round"
            data-testid="beda-caro-rules-toggle"
            aria-label={t("game.caro.rules.open")}
            aria-expanded={rulesOpen}
            onClick={() => setRulesOpen((open) => !open)}
          >
            ?
          </button>
          {rulesOpen ? (
            <div className="beda-caro-rules" data-testid="beda-caro-rules">
              <p className="beda-caro-rules-title">{t("game.caro.rules.title")}</p>
              <ul>
                <li>{t("game.caro.rules.five")}</li>
                <li>{t("game.caro.rules.clock")}</li>
                <li>{t("game.caro.rules.timeout")}</li>
                <li>{t("game.caro.rules.xu")}</li>
              </ul>
              <button type="button" data-testid="beda-caro-rules-close" onClick={() => setRulesOpen(false)}>
                {t("game.caro.rules.close")}
              </button>
            </div>
          ) : null}
        </header>

        {boss ? (
          <div className="beda-caro-plaque" data-testid="beda-caro-boss-plaque">
            {t("game.caro.boss.flash")}
          </div>
        ) : null}

        <div className="beda-caro-players">
          <CaroSeat
            name={t("game.caro.match.you")}
            stone={match.you}
            turn={myTurn}
            left={myTurn ? left : null}
            total={match.turnSeconds * 1000}
            bubble={mine ? t(`game.caro.chat.${mine}`) : null}
          >
            <CaroAvatar locale={locale} gender={me.gender} look={me.look} />
          </CaroSeat>
          <div className="beda-caro-jar" data-testid="beda-caro-jar">
            <svg viewBox="0 0 48 52" aria-hidden>
              <path d="M12 12 H36 V16 Q45 20 45 32 Q45 50 24 50 Q3 50 3 32 Q3 20 12 16 Z" fill="#E6F6FB" stroke="#8FB9C9" strokeWidth="2" />
              <rect x="10" y="5" width="28" height="8" rx="3" fill="#C99A63" stroke="#8A5B2E" strokeWidth="1.6" />
              {match.pot > 0 ? (
                <g fill="#F5C242" stroke="#B88121" strokeWidth="1.3">
                  <ellipse cx="16" cy="42" rx="8" ry="4" />
                  <ellipse cx="31" cy="43" rx="8" ry="4" />
                  <ellipse cx="23" cy="37" rx="8" ry="4" />
                  <ellipse cx="33" cy="34" rx="7" ry="3.6" />
                  <ellipse cx="17" cy="31" rx="7" ry="3.6" />
                </g>
              ) : null}
            </svg>
            <span data-testid="beda-caro-pot">
              {match.pot > 0 ? t("game.caro.pot", { xu: match.pot }) : t("game.caro.casual")}
            </span>
          </div>
          <CaroSeat
            name={opponent.nickname}
            stone={match.you === "x" ? "o" : "x"}
            turn={active && !myTurn}
            left={active && !myTurn && match.deadlineAt != null ? left : null}
            total={match.turnSeconds * 1000}
            bubble={reply ? t(`game.caro.reply.${reply}`) : null}
            boss={boss}
          >
            <CaroAvatar locale={locale} gender={theirs.gender} look={theirs.look} />
          </CaroSeat>
        </div>

        <p className="beda-caro-status" role="status" data-testid="beda-caro-status">
          {status}
        </p>
        {warned ? (
          <p className="beda-caro-warning" role="alert" data-testid="beda-caro-warning">
            {t("game.caro.match.warning")}
          </p>
        ) : null}

        <CaroBoard
          match={match}
          pendingCell={caro.pendingCell}
          playable={myTurn && caro.pendingCell == null}
          twoTap={twoTap}
          onPlace={place}
        />

        <button
          type="button"
          role="switch"
          aria-checked={twoTap}
          className={twoTap ? "beda-caro-switch is-on" : "beda-caro-switch"}
          data-testid="beda-caro-two-tap"
          onClick={toggleTwoTap}
        >
          <span aria-hidden />
          {t("game.caro.match.twoTap")}
        </button>

        <div className="beda-caro-chips">
          {CHATS.map((value) => (
            <button key={value} type="button" data-testid={`beda-caro-chat-${value}`} onClick={() => chat(value)}>
              {t(`game.caro.chat.${value}`)}
            </button>
          ))}
        </div>

        <footer className="beda-caro-foot">
          {active ? (
            asking ? (
              <div className="beda-caro-confirm" data-testid="beda-caro-forfeit-confirm">
                <p>{match.stake > 0 ? t("game.caro.match.forfeitAskPaid", { xu: match.stake }) : t("game.caro.match.forfeitAsk")}</p>
                <button
                  type="button"
                  className="is-danger"
                  data-testid="beda-caro-forfeit-yes"
                  disabled={caro.pending === "forfeit"}
                  onClick={() => void caro.forfeit()}
                >
                  {t("game.caro.match.forfeit")}
                </button>
                <button type="button" data-testid="beda-caro-forfeit-no" onClick={() => setAsking(false)}>
                  {t("game.caro.match.keepPlaying")}
                </button>
              </div>
            ) : (
              <button type="button" className="beda-caro-quiet" data-testid="beda-caro-forfeit" onClick={() => setAsking(true)}>
                {t("game.caro.match.forfeit")}
              </button>
            )
          ) : resultHidden ? (
            <button type="button" className="beda-caro-quiet" data-testid="beda-caro-show-result" onClick={() => setResultHidden(false)}>
              {t("game.caro.result.show")}
            </button>
          ) : null}
        </footer>
      </div>

      {!active && !resultHidden ? (
        <CaroResultOverlay
          match={match}
          me={me}
          theirs={theirs}
          quest={caro.status?.dailyQuest ?? null}
          balanceXu={caro.status?.balanceXu ?? null}
          claiming={caro.claimingQuest}
          onClaim={() => void caro.claimQuest()}
          onRematch={caro.rematch}
          onClose={caro.dismiss}
          onBoard={() => setResultHidden(true)}
        />
      ) : null}
    </div>
  );
}

export function CaroSeat({
  name,
  stone,
  turn,
  left,
  total,
  bubble,
  boss = false,
  children,
}: {
  name: string;
  stone: CaroStone;
  turn: boolean;
  /** Milliseconds left on this side's clock, or null when it has none. */
  left: number | null;
  total: number;
  bubble: string | null;
  boss?: boolean;
  children: React.ReactNode;
}) {
  const urgent = left != null && left <= URGENT_MS;
  const fraction = left == null ? (turn ? 0.25 : 1) : Math.min(1, left / Math.max(1, total));
  return (
    <div
      className={["beda-caro-seat", turn ? "is-turn" : "", urgent ? "is-urgent" : "", boss ? "is-boss" : ""]
        .filter(Boolean)
        .join(" ")}
      data-testid={`beda-caro-seat-${stone}`}
    >
      {bubble ? (
        <span className="beda-caro-bubble" data-testid="beda-caro-bubble">
          {bubble}
        </span>
      ) : null}
      <span className="beda-caro-ring">
        <svg className={turn && left == null ? "is-spinning" : undefined} viewBox="0 0 68 68" aria-hidden>
          <circle cx="34" cy="34" r="30" className="beda-caro-ring-track" />
          {turn ? (
            <circle
              cx="34"
              cy="34"
              r="30"
              className="beda-caro-ring-time"
              strokeDasharray={RING}
              strokeDashoffset={RING * (1 - fraction)}
              transform="rotate(-90 34 34)"
            />
          ) : null}
        </svg>
        {children}
      </span>
      <span className="beda-caro-seat-name">
        <span className="beda-caro-stone" aria-label={stone.toUpperCase()}>
          <CaroPiece stone={stone} />
        </span>
        <span>{name}</span>
      </span>
    </div>
  );
}
