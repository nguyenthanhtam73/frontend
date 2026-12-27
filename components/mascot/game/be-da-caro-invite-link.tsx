"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { CaroPiece } from "@/components/mascot/game/be-da-caro-board";
import type { CaroController } from "@/components/mascot/game/use-caro";
import { caroInviteOpen, type CaroInviteGuest } from "@/components/mascot/game/use-caro-invite";
import type { CaroInvite } from "@/lib/mascot/game/caro-invite";
import { copyText, shareLink } from "@/lib/mascot/game/caro-share";

const COPIED_MS = 2400;

/** «Mời bạn đánh 1 ván». */
export function CaroInviteButton({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  const t = useTranslations("mascot");
  return (
    <button
      type="button"
      className="beda-caro-invite-open"
      data-testid="beda-caro-invite-open"
      aria-haspopup="dialog"
      disabled={busy}
      onClick={onClick}
    >
      <span aria-hidden>💌</span>
      {busy ? t("game.caro.invite.creating") : t("game.caro.invite.action")}
    </button>
  );
}

export function CaroInviteShareSheet({ caro, link }: { caro: CaroController; link: CaroInvite }) {
  const t = useTranslations("mascot");
  const url = `${typeof window === "undefined" ? "" : (window.location?.origin ?? "")}${link.sharePath}`;
  /** Which control last put the link on the clipboard, or that nothing could. */
  const [copied, setCopied] = useState<"share" | "copy" | "failed" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [asking, setAsking] = useState(false);
  const open = caroInviteOpen(link);
  const { close } = caro.invite;

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  function show(next: "share" | "copy" | "failed") {
    setCopied(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(null), COPIED_MS);
  }

  async function share() {
    const outcome = await shareLink({ title: t("game.caro.invite.shareTitle"), text: t("game.caro.invite.shareText"), url });
    if (outcome === "copied") show("share");
    if (outcome === "failed") show("failed");
  }

  async function copy() {
    show((await copyText(url)) ? "copy" : "failed");
  }

  return (
    <div className="beda-caro-scrim" data-testid="beda-caro-invite-scrim" onClick={close}>
      <div
        className="beda-caro-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t("game.caro.invite.action")}
        data-testid="beda-caro-invite"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="beda-caro-sheet-head">
          <span className="beda-caro-grip" aria-hidden />
          <p className="beda-caro-sheet-title">{t("game.caro.invite.action")}</p>
          <button
            type="button"
            className="beda-caro-invite-x"
            data-testid="beda-caro-invite-close"
            aria-label={t("game.caro.invite.close")}
            onClick={close}
          >
            ×
          </button>
        </header>
        <div className="beda-caro-invite-hero">
          <span aria-hidden>
            <CaroPiece stone="x" />
            <CaroPiece stone="o" />
          </span>
          <p>{t("game.caro.invite.lead")}</p>
        </div>
        {open ? (
          <>
            <p className="beda-caro-invite-url" data-testid="beda-caro-invite-url">
              {url}
            </p>
            <button type="button" className="beda-caro-cta" data-testid="beda-caro-invite-share" onClick={() => void share()}>
              {copied === "share" ? t("game.caro.invite.linkCopied") : t("game.caro.invite.share")}
            </button>
            <button type="button" className="beda-caro-later" data-testid="beda-caro-invite-copy" onClick={() => void copy()}>
              {copied === "copy" ? t("game.caro.invite.copied") : t("game.caro.invite.copy")}
            </button>
            {copied === "failed" ? (
              <p className="beda-caro-small" role="alert" data-testid="beda-caro-invite-copy-failed">
                {t("game.caro.invite.copyFailed")}
              </p>
            ) : null}
            <p className="beda-caro-small" data-testid="beda-caro-invite-note">
              {t("game.caro.invite.note")}
            </p>
            <p className="beda-caro-invite-wait" role="status">
              {t("game.caro.invite.waiting")}
            </p>
            {asking ? (
              <div className="beda-caro-invite-confirm">
                <span>{t("game.caro.invite.cancelAsk")}</span>
                <button
                  type="button"
                  className="is-danger"
                  data-testid="beda-caro-invite-cancel-yes"
                  disabled={caro.invite.pending === "cancel"}
                  onClick={() => void caro.cancelInvite()}
                >
                  {t("game.caro.invite.cancelYes")}
                </button>
                <button type="button" onClick={() => setAsking(false)}>
                  {t("game.caro.invite.cancelNo")}
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="beda-caro-invite-quiet"
                data-testid="beda-caro-invite-cancel"
                onClick={() => setAsking(true)}
              >
                {t("game.caro.invite.cancel")}
              </button>
            )}
          </>
        ) : (
          <>
            <p className="beda-caro-invite-wait" role="status" data-testid="beda-caro-invite-used">
              {t("game.caro.invite.used")}
            </p>
            <button
              type="button"
              className="beda-caro-cta"
              data-testid="beda-caro-invite-renew"
              disabled={caro.invite.pending === "create"}
              onClick={() => void caro.inviteFriend()}
            >
              {caro.invite.pending === "create" ? t("game.caro.invite.creating") : t("game.caro.invite.renew")}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/** A guest opened my link and is waiting for me. */
export function CaroInviteGuestBanner({ caro, guest }: { caro: CaroController; guest: CaroInviteGuest }) {
  const t = useTranslations("mascot");
  const name = guest.guestName || t("game.caro.invite.someone");
  return (
    <div className="beda-caro-banner is-invite" role="alertdialog" data-testid="beda-caro-invite-guest">
      <span className="beda-caro-invite-badge" aria-hidden>
        💌
      </span>
      <div className="beda-caro-banner-copy">
        <p className="beda-caro-banner-title">{t("game.caro.invite.joined", { name })}</p>
        <p className="beda-caro-banner-sub">{t("game.caro.casual")}</p>
        <div className="beda-caro-banner-actions">
          <button
            type="button"
            className="is-accept"
            data-testid="beda-caro-invite-accept"
            disabled={caro.invite.pending === "accept"}
            onClick={() => void caro.invite.accept()}
          >
            {t("game.caro.invite.accept")}
          </button>
          <button type="button" data-testid="beda-caro-invite-later" onClick={caro.invite.later}>
            {t("game.caro.invite.later")}
          </button>
        </div>
      </div>
    </div>
  );
}
