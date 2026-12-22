"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";

import { GameIcon } from "@/components/mascot/game/icons";

export type FriendCardAction = "wave" | "heart" | "outfit";

export function BeDaFriendCard({
  friendId,
  nickname,
  onClose,
  onAction,
  onHide,
  extraActions,
  hideStep: hideStepProp,
}: {
  friendId: string;
  nickname: string;
  onClose: () => void;
  onAction: (kind: FriendCardAction) => void;
  onHide: (id: string) => void;
  extraActions?: ReactNode;
  /** Test hook: force hide confirmation UI without interaction. */
  hideStep?: "idle" | "confirm";
}) {
  const t = useTranslations("mascot");
  const [hideStepInternal, setHideStepInternal] = useState<"idle" | "confirm">("idle");
  const hideStep = hideStepProp ?? hideStepInternal;
  const setHideStep = (step: "idle" | "confirm") => {
    if (hideStepProp === undefined) setHideStepInternal(step);
  };

  useEffect(() => {
    setHideStepInternal("idle");
  }, [friendId]);

  return (
    <div
      className="beda-actions beda-card beda-friend-card"
      data-testid="beda-actions"
      role="group"
      aria-label={nickname}
    >
      <div className="beda-friend-card-head">
        <p className="beda-card-name">{nickname}</p>
        <button
          type="button"
          className="beda-friend-card-close"
          data-testid="beda-friend-card-close"
          aria-label={t("game.friendCardClose")}
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <div className="beda-action-row is-primary">
        <button type="button" className="beda-action is-wave" data-testid="beda-friend-wave" onClick={() => onAction("wave")}>
          <GameIcon name="wave" />
          {t("game.wave")}
        </button>
        <button type="button" className="beda-action" data-testid="beda-friend-heart" onClick={() => onAction("heart")}>
          <GameIcon name="heart" />
          {t("game.heart")}
        </button>
        <button type="button" className="beda-action" data-testid="beda-friend-outfit" onClick={() => onAction("outfit")}>
          <GameIcon name="outfit" />
          {t("game.outfit")}
        </button>
      </div>
      {extraActions}
      <footer className="beda-friend-card-foot" data-hide-step={hideStep}>
        {hideStep === "confirm" ? (
          <>
            <p className="beda-hide-note">{t("game.hideFriendNote")}</p>
            <div className="beda-hide-confirm">
              <button type="button" className="beda-hide-cancel" data-testid="beda-hide-cancel" onClick={() => setHideStep("idle")}>
                {t("game.hideFriendCancel")}
              </button>
              <button
                type="button"
                className="beda-hide-confirm-btn"
                data-testid="beda-hide-confirm"
                onClick={() => onHide(friendId)}
              >
                {t("game.hideFriendConfirm")}
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            className="beda-hide-foot"
            data-testid="beda-hide-friend"
            onClick={() => setHideStep("confirm")}
          >
            {t("game.hideFriend")}
          </button>
        )}
      </footer>
    </div>
  );
}