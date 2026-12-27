"use client";

import { useTranslations } from "next-intl";

import { CaroEarnBanner, CaroProblemNotice } from "@/components/mascot/game/be-da-caro-notice";
import { CaroAvatar, CoinIcon, useCountdown } from "@/components/mascot/game/be-da-caro-parts";
import { personAppearance, type CaroController, type CaroNotice } from "@/components/mascot/game/use-caro";
import { CARO_CHALLENGE_TTL_MS, type CaroChallenge } from "@/lib/mascot/game/caro";

/** «X thách đấu bạn», with the 30s the server gives an answer. */
export function CaroIncomingBanner({
  caro,
  challenge,
  locale,
}: {
  caro: CaroController;
  challenge: CaroChallenge;
  locale: string;
}) {
  const t = useTranslations("mascot");
  const left = useCountdown(challenge.expiresAt);
  const seconds = Math.ceil(left / 1000);
  const look = personAppearance(challenge.from);
  const balance = caro.status?.balanceXu;
  const short = balance != null && challenge.stake > balance;
  return (
    <div className="beda-caro-banner" role="alertdialog" data-testid="beda-caro-incoming">
      <CaroAvatar locale={locale} gender={look.gender} look={look.look} />
      <div className="beda-caro-banner-copy">
        <p className="beda-caro-banner-title">{t("game.caro.incoming.title", { name: challenge.from.nickname })}</p>
        <p className="beda-caro-banner-sub">
          <CoinIcon />
          {challenge.stake > 0
            ? t("game.caro.incoming.paid", { pot: challenge.stake * 2, stake: challenge.stake })
            : t("game.caro.casual")}
          <span data-testid="beda-caro-incoming-seconds">{t("game.caro.seconds", { seconds })}</span>
        </p>
        {short ? (
          <CaroEarnBanner
            balanceXu={balance}
            requiredXu={challenge.stake}
            onCasual={challenge.from.id ? () => void caro.counterCasual(challenge) : undefined}
            casualLabel={t("game.caro.earn.counter")}
          />
        ) : null}
        <div className="beda-caro-banner-actions">
          <button
            type="button"
            className="is-accept"
            data-testid="beda-caro-accept"
            disabled={caro.pending === "accept" || short}
            onClick={() => void caro.accept(challenge)}
          >
            {t("game.caro.incoming.accept")}
          </button>
          <button type="button" data-testid="beda-caro-decline" onClick={() => void caro.decline(challenge)}>
            {t("game.caro.incoming.decline")}
          </button>
        </div>
      </div>
      <span className="beda-caro-banner-bar" style={{ width: `${(100 * left) / CARO_CHALLENGE_TTL_MS}%` }} aria-hidden />
    </div>
  );
}

export function CaroOutgoingPill({ caro, challenge }: { caro: CaroController; challenge: CaroChallenge }) {
  const t = useTranslations("mascot");
  const left = useCountdown(challenge.expiresAt);
  return (
    <div className="beda-caro-pill" role="status" data-testid="beda-caro-outgoing">
      <span>
        {t("game.caro.outgoing.wait", { name: challenge.to.nickname, seconds: Math.ceil(left / 1000) })}
      </span>
      <button type="button" data-testid="beda-caro-cancel" onClick={() => void caro.cancel()}>
        {t("game.caro.outgoing.cancel")}
      </button>
    </div>
  );
}

export function CaroToast({ caro, notice }: { caro: CaroController; notice: CaroNotice }) {
  const t = useTranslations("mascot");
  if (notice.kind === "problem") {
    return (
      <div className="beda-caro-toast" data-testid="beda-caro-toast">
        <CaroProblemNotice problem={notice.problem} onResume={(matchId) => void caro.resume(matchId)} />
      </div>
    );
  }
  if (notice.kind === "reward") {
    return (
      <div className="beda-caro-toast is-reward" role="status" data-testid="beda-caro-toast">
        <p>
          <CoinIcon />
          {t("game.caro.quest.toast", { xu: notice.xu })}
        </p>
      </div>
    );
  }
  return (
    <div className="beda-caro-toast" role="status" data-testid="beda-caro-toast">
      <p>{t(`game.caro.notice.${notice.kind}`, { name: notice.name })}</p>
    </div>
  );
}
