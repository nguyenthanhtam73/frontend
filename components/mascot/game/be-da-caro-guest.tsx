"use client";

import { useCallback, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";

import { CaroBoard, CaroPiece } from "@/components/mascot/game/be-da-caro-board";
import { CaroSeat } from "@/components/mascot/game/be-da-caro-match";
import { CaroProblemNotice } from "@/components/mascot/game/be-da-caro-notice";
import { CaroAvatar, useCountdown } from "@/components/mascot/game/be-da-caro-parts";
import { CaroContender } from "@/components/mascot/game/be-da-caro-result";
import type { CaroAppearance } from "@/components/mascot/game/use-caro";
import { useCaroGuest, type CaroGuestController } from "@/components/mascot/game/use-caro-guest";
import { Link } from "@/i18n/navigation";
import { viewerOutcome, type CaroExpression } from "@/lib/mascot/game/caro";
import { CARO_GUEST_NAME_MAX, type CaroGuestMatch, type CaroInvitePreview } from "@/lib/mascot/game/caro-invite";
import { lobbyLook } from "@/lib/mascot/game/lobby-live";
import { DEFAULT_GAME_LOOK } from "@/lib/mascot/game/look";

/** The guest has no Bé Da yet. They borrow one until they sign up. */
const GUEST_LOOK: CaroAppearance = { gender: "female", look: { ...DEFAULT_GAME_LOOK, outfit: "outfit_hoodie" } };
const BOT_LOOK: CaroAppearance = { gender: "female", look: DEFAULT_GAME_LOOK };

function inviterLook(preview: CaroInvitePreview | null): CaroAppearance {
  const mascot = preview?.mascot;
  if (!mascot) return BOT_LOOK;
  return { gender: mascot.gender ?? "female", look: lobbyLook(mascot.outfit, mascot.hair, mascot.accessory) };
}

export function CaroGuestScreen({ code, locale }: { code: string; locale: string }) {
  const t = useTranslations("mascot");
  const guest = useCaroGuest(code);
  const { view } = guest;
  const friend = inviterLook(guest.preview);

  return (
    <div className="beda-caro caro-guest" data-testid="caro-guest" data-phase={view.phase}>
      <div className="caro-guest-column">
        <header className="caro-guest-brand">
          <Link href="/" prefetch={false}>
            DaDiary
          </Link>
          <span>{t("game.caro.invite.brand")}</span>
        </header>

        {view.phase === "loading" ? (
          <p className="caro-guest-loading" role="status">
            {t("game.caro.invite.loading")}
          </p>
        ) : null}

        {view.phase === "offline" ? (
          <Card testId="caro-guest-offline" title={t("game.caro.invite.offlineTitle")}>
            <button type="button" className="beda-caro-cta" data-testid="caro-guest-retry" onClick={() => void guest.reload()}>
              {t("game.caro.invite.retry")}
            </button>
          </Card>
        ) : null}

        {view.phase === "preview" ? <Preview guest={guest} preview={view.preview} look={friend} locale={locale} /> : null}

        {view.phase === "own" ? (
          <Card testId="caro-guest-own" title={t("game.caro.invite.ownTitle")}>
            <p className="caro-guest-text">{t("game.caro.invite.ownLine")}</p>
            <Link href="/be-da" prefetch={false} className="caro-guest-link-cta">
              {t("game.caro.invite.ownCta")}
            </Link>
          </Card>
        ) : null}

        {view.phase === "dead" ? (
          <Card testId="caro-guest-dead" title={t(`game.caro.invite.dead.${view.reason}.title`)}>
            <p className="caro-guest-text">{t(`game.caro.invite.dead.${view.reason}.line`)}</p>
            <Link href="/" prefetch={false} className="caro-guest-link-cta" data-testid="caro-guest-explore">
              {t("game.caro.invite.explore")}
            </Link>
          </Card>
        ) : null}

        {view.phase === "playing" ? (
          view.guest.waiting && !view.guest.completed ? (
            <Waiting guest={guest} match={view.guest} look={friend} locale={locale} />
          ) : (
            <Table key={view.guest.match.matchId} guest={guest} match={view.guest} friend={friend} locale={locale} />
          )
        ) : null}
      </div>
    </div>
  );
}

function Card({ testId, title, children }: { testId: string; title: string; children: ReactNode }) {
  return (
    <section className="caro-guest-card" data-testid={testId}>
      <div className="caro-guest-card-head">
        <h1>{title}</h1>
      </div>
      {children}
    </section>
  );
}

function Preview({
  guest,
  preview,
  look,
  locale,
}: {
  guest: CaroGuestController;
  preview: CaroInvitePreview;
  look: CaroAppearance;
  locale: string;
}) {
  const t = useTranslations("mascot");
  const [name, setName] = useState("");
  const inviter = preview.inviterName || t("game.caro.invite.friend");
  const joining = guest.pending === "join";
  return (
    <form
      className="caro-guest-card"
      data-testid="caro-guest-preview"
      onSubmit={(event) => {
        event.preventDefault();
        void guest.join(name);
      }}
    >
      <div className="caro-guest-card-head">
        <div className="caro-guest-hero">
          <CaroPiece stone="x" />
          <CaroAvatar locale={locale} gender={look.gender} look={look.look} />
          <CaroPiece stone="o" />
        </div>
        <h1>{t("game.caro.invite.headline", { name: inviter })}</h1>
        <p className="caro-guest-badge" data-testid="caro-guest-badge">
          {t("game.caro.invite.badge")}
        </p>
      </div>
      <p className="caro-guest-text">{t("game.caro.invite.pitch")}</p>
      <input
        className="caro-guest-input"
        data-testid="caro-guest-name"
        type="text"
        name="guest_name"
        autoComplete="nickname"
        maxLength={CARO_GUEST_NAME_MAX}
        placeholder={t("game.caro.invite.namePlaceholder")}
        aria-label={t("game.caro.invite.namePlaceholder")}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <Problem guest={guest} />
      <button type="submit" className="beda-caro-cta" data-testid="caro-guest-join" disabled={joining}>
        {joining ? t("game.caro.invite.joining") : t("game.caro.invite.join")}
      </button>
    </form>
  );
}

function Problem({ guest }: { guest: CaroGuestController }) {
  return guest.problem ? <CaroProblemNotice problem={guest.problem} /> : null;
}

function Waiting({
  guest,
  match,
  look,
  locale,
}: {
  guest: CaroGuestController;
  match: CaroGuestMatch;
  look: CaroAppearance;
  locale: string;
}) {
  const t = useTranslations("mascot");
  const left = useCountdown(guest.waitUntil);
  const seconds = Math.ceil(left / 1000);
  const inviter = match.inviterName || t("game.caro.invite.friend");
  return (
    <Card testId="caro-guest-waiting" title={t("game.caro.invite.calling", { name: inviter })}>
      <div className="caro-guest-wait">
        <span className="caro-guest-wait-ring" aria-hidden />
        <CaroAvatar locale={locale} gender={look.gender} look={look.look} />
        <strong data-testid="caro-guest-countdown" role="timer">
          {seconds}
        </strong>
      </div>
      <p className="caro-guest-text">{t("game.caro.invite.callingLine")}</p>
      <Problem guest={guest} />
      <button
        type="button"
        className="beda-caro-cta"
        data-testid="caro-guest-bot"
        disabled={guest.pending === "bot"}
        onClick={() => void guest.playBot()}
      >
        {t("game.caro.invite.playBot")}
      </button>
    </Card>
  );
}

function Table({
  guest,
  match: held,
  friend,
  locale,
}: {
  guest: CaroGuestController;
  match: CaroGuestMatch;
  friend: CaroAppearance;
  locale: string;
}) {
  const t = useTranslations("mascot");
  const { match, isBotFallback, completed } = held;
  const theirs = isBotFallback ? BOT_LOOK : friend;
  const inviter = held.inviterName || t("game.caro.invite.friend");
  const opponent = isBotFallback ? t("game.caro.invite.bot") : inviter;
  const myTurn = !completed && match.turn === match.you;
  const left = useCountdown(completed ? null : match.deadlineAt);
  const seconds = Math.ceil(left / 1000);
  const [asking, setAsking] = useState(false);
  const [resultHidden, setResultHidden] = useState(false);
  const move = guest.move;
  const place = useCallback((row: number, col: number) => void move(row, col), [move]);

  const status = completed
    ? t("game.caro.match.over")
    : myTurn
      ? t("game.caro.match.turnYou", { seconds })
      : match.deadlineAt == null
        ? t("game.caro.match.thinking", { name: opponent })
        : t("game.caro.match.turnOther", { name: opponent, seconds });

  return (
    <div className="caro-guest-table" data-testid="caro-guest-match" data-status={match.status}>
      <p className="caro-guest-badge" data-testid="caro-guest-mode">
        {isBotFallback ? t("game.caro.invite.vsBot") : t("game.caro.invite.vsFriend", { name: inviter })}
      </p>
      <div className="beda-caro-players">
        <CaroSeat
          name={held.guestName || t("game.caro.match.you")}
          stone={match.you}
          turn={myTurn}
          left={myTurn && match.deadlineAt != null ? left : null}
          total={match.turnSeconds * 1000}
          bubble={null}
        >
          <CaroAvatar locale={locale} gender={GUEST_LOOK.gender} look={GUEST_LOOK.look} />
        </CaroSeat>
        <span className="caro-guest-versus">{t("game.caro.casual")}</span>
        <CaroSeat
          name={opponent}
          stone={match.you === "x" ? "o" : "x"}
          turn={!completed && !myTurn}
          left={!completed && !myTurn && match.deadlineAt != null ? left : null}
          total={match.turnSeconds * 1000}
          bubble={null}
        >
          <CaroAvatar locale={locale} gender={theirs.gender} look={theirs.look} />
        </CaroSeat>
      </div>

      <p className="beda-caro-status" role="status" data-testid="caro-guest-status">
        {status}
      </p>
      {guest.stale && !completed ? (
        <p className="beda-caro-small" role="status" data-testid="caro-guest-stale">
          {t("game.caro.invite.reconnecting")}
        </p>
      ) : null}
      {!completed && match.timeoutWarning && match.timeoutPlayer === match.you ? (
        <p className="beda-caro-warning" role="alert">
          {t("game.caro.match.warning")}
        </p>
      ) : null}

      <CaroBoard
        match={match}
        pendingCell={guest.pendingCell}
        playable={myTurn && guest.pendingCell == null}
        twoTap={false}
        onPlace={place}
      />
      <Problem guest={guest} />

      {completed ? (
        resultHidden ? (
          <button
            type="button"
            className="beda-caro-cta caro-guest-show"
            data-testid="caro-guest-show-result"
            onClick={() => setResultHidden(false)}
          >
            {t("game.caro.result.show")}
          </button>
        ) : null
      ) : asking ? (
        <div className="beda-caro-confirm">
          <p>{t("game.caro.match.forfeitAsk")}</p>
          <button
            type="button"
            className="is-danger"
            data-testid="caro-guest-forfeit-yes"
            disabled={guest.pending === "forfeit"}
            onClick={() => void guest.forfeit()}
          >
            {t("game.caro.match.forfeit")}
          </button>
          <button type="button" onClick={() => setAsking(false)}>
            {t("game.caro.match.keepPlaying")}
          </button>
        </div>
      ) : (
        <button type="button" className="beda-caro-quiet" data-testid="caro-guest-forfeit" onClick={() => setAsking(true)}>
          {t("game.caro.match.forfeit")}
        </button>
      )}

      {completed && !resultHidden ? (
        <Result held={held} theirs={theirs} opponent={opponent} onBoard={() => setResultHidden(true)} />
      ) : null}
    </div>
  );
}

function Result({
  held,
  theirs,
  opponent,
  onBoard,
}: {
  held: CaroGuestMatch;
  theirs: CaroAppearance;
  opponent: string;
  onBoard: () => void;
}) {
  const t = useTranslations("mascot");
  const { match } = held;
  const outcome = viewerOutcome(match) ?? "void";
  const faces = outcome === "win" || outcome === "loss" ? match.expressions : null;
  const myFace: CaroExpression | null = faces ? (outcome === "win" ? faces.winner : faces.loser) : null;
  const theirFace: CaroExpression | null = faces ? (outcome === "win" ? faces.loser : faces.winner) : null;
  return (
    <div className="beda-caro-result-scrim caro-guest-result-scrim">
      <div className="beda-caro-result" role="dialog" aria-modal="true" data-testid="caro-guest-result" data-outcome={outcome}>
        <div className="beda-caro-result-head">
          <p className="beda-caro-result-title">{t(`game.caro.result.${outcome}`)}</p>
          {match.endReason ? <p className="beda-caro-result-reason">{t(`game.caro.reason.${match.endReason}`)}</p> : null}
        </div>
        <div className="beda-caro-duel">
          <CaroContender name={held.guestName || t("game.caro.match.you")} look={GUEST_LOOK} expression={myFace} />
          <CaroContender name={opponent} look={theirs} expression={theirFace} />
        </div>
        <div className="caro-guest-convert">
          <p className="caro-guest-convert-title">{t("game.caro.invite.convertTitle")}</p>
          <p className="beda-caro-small">{t("game.caro.invite.convertLine")}</p>
          <Link href="/register" prefetch={false} className="caro-guest-link-cta" data-testid="caro-guest-register">
            {t("game.caro.invite.register")}
          </Link>
          <Link href="/login" prefetch={false} className="caro-guest-login" data-testid="caro-guest-login">
            {t("game.caro.invite.login")}
          </Link>
        </div>
        <div className="beda-caro-result-links">
          <button type="button" data-testid="caro-guest-view-board" onClick={onBoard}>
            {t("game.caro.result.board")}
          </button>
        </div>
      </div>
    </div>
  );
}
