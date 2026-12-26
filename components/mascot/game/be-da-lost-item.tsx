"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { FriendshipNote, lostItemSrc } from "@/components/mascot/game/be-da-activities";
import { AiFace } from "@/components/mascot/game/be-da-ai-face";
import type { AiLostClaim, AiLostItem, AiCompanion } from "@/lib/mascot/game/ai-activities-api";

/** Screen position of the item. The Pixi runtime moves it with the camera. */
export function BeDaLostMarker({
  item,
  highlight,
  onOpen,
}: {
  item: AiLostItem;
  highlight: boolean;
  onOpen: () => void;
}) {
  const t = useTranslations("mascot");
  return (
    <button
      type="button"
      className={highlight ? "beda-lost-marker is-found" : "beda-lost-marker"}
      data-testid="beda-lost-marker"
      data-item={item.itemId}
      data-pixi-mark="lost"
      data-nx={item.x}
      data-ny={item.y}
      style={{ left: `${item.x * 100}%`, top: `${item.y * 100}%` }}
      aria-label={t("game.ai.lost.marker", { item: item.itemName })}
      onClick={(event) => {
        event.stopPropagation();
        onOpen();
      }}
    >
      <span className="beda-lost-bob">
        <img src={lostItemSrc(item.itemId)} alt="" draggable={false} />
        <i aria-hidden>✦</i>
        <i aria-hidden>✧</i>
        <i aria-hidden>✦</i>
      </span>
    </button>
  );
}

export function BeDaLostCard({
  locale,
  item,
  owner,
  busy,
  failed,
  onClaim,
  onClose,
}: {
  locale: string;
  item: AiLostItem;
  owner: AiCompanion | undefined;
  busy: boolean;
  failed: boolean;
  onClaim: () => Promise<AiLostClaim | null>;
  onClose: () => void;
}) {
  const t = useTranslations("mascot");
  const [claim, setClaim] = useState<AiLostClaim | null>(null);
  const persona = item.ownerPersona;
  return (
    <div className="beda-lost-card beda-card" role="dialog" aria-label={item.itemName} data-testid="beda-lost-card">
      <button type="button" className="beda-friend-card-close" aria-label={t("game.ai.close")} onClick={onClose}>
        ×
      </button>
      <div className="beda-lost-card-head">
        <img src={lostItemSrc(item.itemId)} alt="" />
        {persona ? <AiFace locale={locale} persona={persona} gender={owner?.gender} look={owner?.look} round /> : null}
      </div>
      {claim ? (
        <div className="beda-lost-card-done" data-testid="beda-lost-card-done">
          <p>{t("game.ai.lost.done", { item: item.itemName, name: item.ownerName })}</p>
          <FriendshipNote friendship={claim.friendship} />
          <button type="button" className="beda-ai-cta" onClick={onClose}>
            {t("game.ai.lost.ok")}
          </button>
        </div>
      ) : (
        <>
          <p className="beda-ai-hint">{item.hint}</p>
          {failed ? (
            <p className="beda-buddy-error" role="alert">
              {t("game.ai.error.generic")}
            </p>
          ) : null}
          <button
            type="button"
            className="beda-ai-cta"
            data-testid="beda-lost-claim"
            disabled={busy}
            onClick={async () => {
              const result = await onClaim();
              if (result) setClaim(result);
            }}
          >
            {t("game.ai.lost.claim", { item: item.itemName, name: item.ownerName })}
          </button>
        </>
      )}
    </div>
  );
}
