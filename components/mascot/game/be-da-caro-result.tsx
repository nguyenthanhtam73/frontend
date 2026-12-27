"use client";

import { useTranslations } from "next-intl";

import { CaroFace } from "@/components/mascot/game/be-da-caro-face";
import { CoinIcon, CrownIcon } from "@/components/mascot/game/be-da-caro-parts";
import type { CaroAppearance } from "@/components/mascot/game/use-caro";
import {
  CARO_QUEST_REWARD_XU,
  caroOpponent,
  viewerOutcome,
  type CaroDailyQuest,
  type CaroExpression,
  type CaroMatch,
} from "@/lib/mascot/game/caro";

export function CaroResultOverlay({
  match,
  me,
  theirs,
  onRematch,
  onClose,
  onBoard,
  quest,
  balanceXu,
  claiming,
  onClaim,
}: {
  match: CaroMatch;
  me: CaroAppearance;
  theirs: CaroAppearance;
  quest: CaroDailyQuest | null;
  /** The wallet now, which a claim on this card moves. */
  balanceXu: number | null;
  claiming: boolean;
  onClaim: () => void;
  onRematch: () => void;
  onClose: () => void;
  onBoard: () => void;
}) {
  const t = useTranslations("mascot");
  const outcome = viewerOutcome(match) ?? "void";
  const decided = outcome === "win" || outcome === "loss";
  // Null on draws and voids, so both keep a plain smile.
  const faces = decided ? match.expressions : null;
  const myFace: CaroExpression | null = faces ? (outcome === "win" ? faces.winner : faces.loser) : null;
  const theirFace: CaroExpression | null = faces ? (outcome === "win" ? faces.loser : faces.winner) : null;
  const opponent = caroOpponent(match);
  const result = match.result;
  const bonus = result?.bossFirstWinBonus ?? 0;

  return (
    <div className="beda-caro-result-scrim">
      <div className="beda-caro-result" data-testid="beda-caro-result" data-outcome={outcome}>
        <div className="beda-caro-result-head">
          <p className="beda-caro-result-title">{t(`game.caro.result.${outcome}`)}</p>
          {match.endReason ? (
            <p className="beda-caro-result-reason">{t(`game.caro.reason.${match.endReason}`)}</p>
          ) : null}
        </div>
        <div className="beda-caro-duel">
          <CaroContender name={t("game.caro.match.you")} look={me} expression={myFace} />
          <CaroContender name={opponent.nickname} look={theirs} expression={theirFace} />
        </div>
        {outcome === "draw" ? <p className="beda-caro-result-line">{t("game.caro.result.drawLine")}</p> : null}
        {outcome === "void" ? <p className="beda-caro-result-line">{t("game.caro.result.voidLine")}</p> : null}
        {result ? (
          <div className="beda-caro-payout" data-testid="beda-caro-payout">
            <p>
              <CoinIcon />
              <strong>
                {result.netXu > 0
                  ? t("game.caro.result.gain", { xu: result.netXu })
                  : result.netXu < 0
                    ? t("game.caro.result.loss_xu", { xu: -result.netXu })
                    : t("game.caro.result.even")}
              </strong>
              <span>{t("game.caro.result.balance", { xu: balanceXu ?? result.balanceXu })}</span>
            </p>
            {result.capped ? (
              <p className="beda-caro-small">{t("game.caro.result.capped", { cap: result.dailyWinCap })}</p>
            ) : null}
          </div>
        ) : (
          <p className="beda-caro-small" data-testid="beda-caro-settling">
            {t("game.caro.result.settling")}
          </p>
        )}
        {bonus > 0 ? (
          <div className="beda-caro-bonus" data-testid="beda-caro-boss-bonus">
            <CrownIcon />
            <div>
              <p>{t("game.caro.boss.bonus", { xu: bonus })}</p>
              <p className="beda-caro-small">{t("game.caro.boss.crownNote")}</p>
            </div>
          </div>
        ) : null}
        {result?.dailyQuestReady ? (
          quest?.claimed ? (
            <p className="beda-caro-quest is-done" data-testid="beda-caro-result-claimed">
              {t("game.caro.quest.claimed", { xu: quest.rewardXu })}
            </p>
          ) : (
            <button
              type="button"
              className="beda-caro-claim is-result"
              data-testid="beda-caro-result-claim"
              disabled={claiming}
              onClick={onClaim}
            >
              {claiming
                ? t("game.caro.quest.claiming")
                : t("game.caro.quest.resultClaim", { xu: quest?.rewardXu ?? CARO_QUEST_REWARD_XU })}
            </button>
          )
        ) : null}
        <button type="button" className="beda-caro-cta" data-testid="beda-caro-rematch" onClick={onRematch}>
          {opponent.isGuest
            ? t("game.caro.invite.again")
            : outcome === "loss"
              ? t("game.caro.result.revenge")
              : t("game.caro.result.again")}
        </button>
        <div className="beda-caro-result-links">
          <button type="button" data-testid="beda-caro-view-board" onClick={onBoard}>
            {t("game.caro.result.board")}
          </button>
          <button type="button" data-testid="beda-caro-close" onClick={onClose}>
            {t("game.caro.result.close")}
          </button>
        </div>
      </div>
    </div>
  );
}

export function CaroContender({
  name,
  look,
  expression,
}: {
  name: string;
  look: CaroAppearance;
  expression: CaroExpression | null;
}) {
  const t = useTranslations("mascot");
  return (
    <figure>
      {expression ? (
        <blockquote data-testid="beda-caro-quote">{t(`game.caro.quote.${expression}`)}</blockquote>
      ) : null}
      <CaroFace expression={expression} gender={look.gender} look={look.look} label={name} />
      <figcaption>{name}</figcaption>
    </figure>
  );
}
