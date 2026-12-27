"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";

import { CaroInviteGuestBanner, CaroInviteShareSheet } from "@/components/mascot/game/be-da-caro-invite-link";
import { CaroIncomingBanner, CaroOutgoingPill, CaroToast } from "@/components/mascot/game/be-da-caro-invites";
import { CaroMatchScreen } from "@/components/mascot/game/be-da-caro-match";
import { CaroLeaderboardModal } from "@/components/mascot/game/be-da-caro-ranks";
import { CaroChallengeSheet } from "@/components/mascot/game/be-da-caro-sheet";
import type { CaroAppearance, CaroController } from "@/components/mascot/game/use-caro";
import { caroOpponent } from "@/lib/mascot/game/caro";

/** Everything caro draws over the game: the board, the sheet, and the invites. */
export function CaroLayer({
  caro,
  me,
  locale,
}: {
  caro: CaroController;
  me: CaroAppearance;
  locale: string;
}) {
  const t = useTranslations("mascot");
  const { showLeaderboard } = caro;
  const closeLeaderboard = useCallback(() => showLeaderboard(false), [showLeaderboard]);
  if (!caro.enabled) return null;
  const match = caro.match;
  const showBoard = match != null && !caro.minimized;
  const busy = match?.status === "active";
  const guest = busy ? null : caro.invite.guest;
  const challenge = busy || guest ? null : (caro.incoming[0] ?? null);
  return (
    <div className="beda-caro" data-testid="beda-caro-layer">
      {showBoard ? (
        <CaroMatchScreen key={match.matchId} caro={caro} match={match} me={me} locale={locale} />
      ) : null}
      {match && caro.minimized ? (
        <button type="button" className="beda-caro-pill is-resume" data-testid="beda-caro-resume" onClick={() => caro.minimize(false)}>
          {t("game.caro.match.resume", { name: caroOpponent(match).nickname })}
        </button>
      ) : null}
      <CaroChallengeSheet caro={caro} locale={locale} />
      {caro.invite.shareOpen && caro.invite.link ? <CaroInviteShareSheet caro={caro} link={caro.invite.link} /> : null}
      {guest ? <CaroInviteGuestBanner key={guest.matchId} caro={caro} guest={guest} /> : null}
      {caro.outgoing && !showBoard ? <CaroOutgoingPill caro={caro} challenge={caro.outgoing} /> : null}
      {challenge ? (
        <CaroIncomingBanner key={challenge.challengeId} caro={caro} challenge={challenge} locale={locale} />
      ) : null}
      {caro.leaderboardOpen ? <CaroLeaderboardModal onClose={closeLeaderboard} /> : null}
      {caro.notice ? <CaroToast caro={caro} notice={caro.notice} /> : null}
    </div>
  );
}
