"use client";

import { useTranslations } from "next-intl";

import { CaroProblemNotice } from "@/components/mascot/game/be-da-caro-notice";
import { CaroAvatar, CoinIcon } from "@/components/mascot/game/be-da-caro-parts";
import type { CaroController } from "@/components/mascot/game/use-caro";
import { CARO_DAILY_WIN_CAP, CARO_OPPONENT_DAILY_LIMIT, CARO_STAKES, type CaroProblem } from "@/lib/mascot/game/caro";

export function CaroChallengeSheet({
  caro,
  locale,
  onEarnXu,
}: {
  caro: CaroController;
  locale: string;
  onEarnXu: () => void;
}) {
  const t = useTranslations("mascot");
  const sheet = caro.sheet;
  if (!sheet) return null;
  const { opponent, stake } = sheet;
  const status = caro.status;
  const stakes = status?.stakes ?? CARO_STAKES;
  const cap = status?.dailyWinCap ?? CARO_DAILY_WIN_CAP;
  const limit = status?.opponentDailyLimit ?? CARO_OPPONENT_DAILY_LIMIT;
  const played = opponent.kind === "bot" ? (status?.paidMatchesToday[opponent.persona] ?? 0) : null;

  // What the server would refuse anyway, said before the tap.
  let blocked: CaroProblem | null = null;
  if (status && stake > 0) {
    if (stake > status.balanceXu) {
      blocked = { code: "insufficient_xu", requiredXu: stake, balanceXu: status.balanceXu };
    } else if (played != null && played >= limit) {
      blocked = { code: "opponent_daily_limit", limit };
    } else if (status.dailyWinXu >= cap) {
      blocked = { code: "daily_win_cap", dailyWinXu: status.dailyWinXu, dailyWinCap: cap };
    }
  }
  const problem = caro.problem ?? blocked;
  const sending = caro.pending === "challenge";

  return (
    <div className="beda-caro-scrim" data-testid="beda-caro-sheet-scrim" onClick={caro.closeSheet}>
      <div
        className="beda-caro-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t("game.caro.sheet.title")}
        data-testid="beda-caro-sheet"
        onClick={(event) => event.stopPropagation()}
      >
        <span className="beda-caro-grip" aria-hidden />
        <p className="beda-caro-sheet-title">{t("game.caro.sheet.title")}</p>
        <div className="beda-caro-sheet-who">
          <CaroAvatar locale={locale} gender={opponent.gender} look={opponent.look} />
          <div>
            <p className="beda-caro-sheet-name">{opponent.name}</p>
            <p className="beda-caro-idle">{t("game.caro.sheet.idle")}</p>
          </div>
        </div>
        <div className="beda-caro-wallet">
          <span data-testid="beda-caro-balance">
            <CoinIcon />
            {t("game.caro.sheet.balance", { xu: status ? status.balanceXu : "…" })}
          </span>
          <span data-testid="beda-caro-daily">
            {t("game.caro.sheet.today", { won: status ? status.dailyWinXu : "…", cap })}
          </span>
        </div>
        <div className="beda-caro-stakes" role="radiogroup" aria-label={t("game.caro.sheet.stakeGroup")}>
          {stakes.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={value === stake}
              className={value === stake ? "beda-caro-stake is-on" : "beda-caro-stake"}
              data-testid={`beda-caro-stake-${value}`}
              onClick={() => caro.setStake(value)}
            >
              <CoinIcon />
              <span>{t("game.caro.stake", { xu: value })}</span>
            </button>
          ))}
        </div>
        <p className="beda-caro-pot-line">
          {stake > 0 ? t("game.caro.pot", { xu: stake * 2 }) : t("game.caro.casual")}
          <span>{t("game.caro.sheet.rule")}</span>
        </p>
        {played != null && stake > 0 ? (
          <p className="beda-caro-small">{t("game.caro.sheet.paidToday", { played, limit })}</p>
        ) : null}
        {problem ? (
          <CaroProblemNotice
            problem={problem}
            onEarnXu={() => {
              caro.closeSheet();
              onEarnXu();
            }}
            onCasual={() => caro.setStake(0)}
            onResume={(matchId) => void caro.resume(matchId)}
          />
        ) : null}
        <button
          type="button"
          className="beda-caro-cta"
          data-testid="beda-caro-submit"
          disabled={sending || blocked != null}
          onClick={() => void caro.submit()}
        >
          {sending ? t("game.caro.sheet.sending") : t("game.caro.sheet.submit")}
        </button>
        <button type="button" className="beda-caro-later" data-testid="beda-caro-later" onClick={caro.closeSheet}>
          {t("game.caro.sheet.later")}
        </button>
      </div>
    </div>
  );
}
