"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import { BedaWardrobeSkeleton } from "@/components/mascot/game/beda-room-sheet-skeleton";
import { SeedBagLoader } from "@/components/mascot/game/be-da-seed-bag";
import { GameIcon } from "@/components/mascot/game/icons";
import { fetchMascot } from "@/lib/api/mascot";
import {
  applyGear,
  closetItems,
  closetTabItems,
  closetTry,
  closetWearing,
  CLOSET_TABS,
  gearChanged,
  type ClosetItem,
  type ClosetTab,
  type ClosetThumb,
  type GearPatch,
} from "@/lib/mascot/game/closet";
import { bubbleColour } from "@/lib/mascot/game/bubble-colour";
import { getGiftRates, type GiftRateCard } from "@/lib/mascot/game/gift-box";
import { sameGameLook, type GameLook } from "@/lib/mascot/game/look";
import type { ShopClosetItem } from "@/lib/mascot/game/xu-shop";
import type { BeDaGender, MascotLoadout } from "@/lib/mascot/model";
import { mascotQueryKey } from "@/lib/mascot/query-key";

const EMPTY_SHOP: readonly ShopClosetItem[] = [];

export function BeDaWardrobe({
  locale,
  gender,
  loadout,
  wornIds,
  closetAdmin,
  wornLook,
  equipped,
  preview,
  patch,
  initialTab = "mine",
  shopCloset = EMPTY_SHOP,
  closetLoading = false,
  onTry,
  onWear,
  onClose,
  onOpenShop,
  onPlantSeed,
}: {
  locale: string;
  gender: BeDaGender;
  /** The loadout the server has now. */
  loadout: MascotLoadout;
  wornIds: readonly string[];
  closetAdmin: boolean;
  wornLook: GameLook | null;
  equipped: GameLook;
  preview: GameLook;
  patch: GearPatch;
  initialTab?: ClosetTab;
  shopCloset?: readonly ShopClosetItem[];
  closetLoading?: boolean;
  onTry: (look: GameLook, patch: GearPatch) => void;
  onWear: () => void;
  onClose: () => void;
  onOpenShop?: () => void;
  onPlantSeed?: (typeKey: string) => Promise<void>;
}) {
  const t = useTranslations("mascot");
  const [tab, setTab] = useState<ClosetTab>(initialTab);
  const tabIds = useId();
  const tabRefs = useRef(new Map<ClosetTab, HTMLButtonElement>());
  const mascot = useQuery({ queryKey: mascotQueryKey, queryFn: fetchMascot, staleTime: 30_000 });
  const items = closetItems({
    gender,
    admin: closetAdmin,
    owned: mascot.data?.ownedItems,
    shop: shopCloset,
    extras: wornIds,
  });
  const rarity = useGiftRarity(items.some((item) => item.source === "gift"));

  // Nam's clips stay off, so a clip saved earlier must not count as a change.
  const worn = wornLook ?? equipped;
  const wornShown = gender === "male" ? { ...worn, clip: null } : worn;
  const tried = applyGear(loadout, patch);
  const saved = sameGameLook(wornShown, preview) && !gearChanged(loadout, patch);
  const shown = closetTabItems(items, tab);

  function pick(next: ClosetTab) {
    setTab(next);
    tabRefs.current.get(next)?.focus();
  }

  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const [pull, setPull] = useState(0);
  function endDrag(target: HTMLElement, pointerId: number) {
    drag.current = null;
    setPull(0);
    try {
      if (target.hasPointerCapture(pointerId)) target.releasePointerCapture(pointerId);
    } catch {
      /* The pointer is already gone after a cancel. */
    }
  }

  return (
    <section
      className="beda-card beda-sheet beda-wardrobe-sheet"
      data-testid="beda-wardrobe"
      data-wardrobe-view={closetLoading ? "loading" : "ready"}
      data-pull={pull}
      role="dialog"
      aria-modal="true"
      aria-label={t("game.wardrobe")}
      style={pull > 0 ? { transform: `translateY(${pull}px)` } : undefined}
    >
      <div
        className="beda-sheet-grab"
        data-testid="beda-wardrobe-grab"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          if ((event.target as Element).closest("button")) return;
          const grab = event.currentTarget;
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
          setPull(0);
          try {
            grab.setPointerCapture(event.pointerId);
            grab.dataset.captured = grab.hasPointerCapture(event.pointerId) ? "yes" : "no";
          } catch {
            grab.dataset.captured = "no";
          }
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          if (!start || start.id !== event.pointerId) return;
          const dy = event.clientY - start.y;
          const dx = event.clientX - start.x;
          setPull(dy > 0 && dy >= Math.abs(dx) ? Math.min(dy, 180) : 0);
        }}
        onPointerUp={(event) => {
          const start = drag.current;
          const dy = start && start.id === event.pointerId ? event.clientY - start.y : 0;
          const dx = start && start.id === event.pointerId ? event.clientX - start.x : 0;
          endDrag(event.currentTarget, event.pointerId);
          if (dy > 72 && Math.abs(dx) < 56) onClose();
        }}
        onPointerCancel={(event) => {
          endDrag(event.currentTarget, event.pointerId);
        }}
      >
        <span className="beda-sheet-handle" aria-hidden />
        <div className="beda-sheet-head">
          <h2>{t("game.wardrobe")}</h2>
          {onOpenShop ? (
            <button type="button" className="beda-closet-shop" data-testid="beda-shop-open" onClick={onOpenShop}>
              <GameIcon name="coin" className="beda-ico-sm" />
              {t("game.shop.open")}
            </button>
          ) : null}
          <button
            type="button"
            className="beda-sheet-x"
            data-testid="beda-wardrobe-close"
            aria-label={t("game.careClose")}
            onClick={onClose}
          >
            <svg viewBox="0 0 32 32" className="beda-ico-sm" aria-hidden>
              <path d="M9 9l14 14M23 9 9 23" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
      <div
        className="beda-closet-tabs"
        role="tablist"
        aria-label={t("game.closet.tabs")}
        onKeyDown={(event) => {
          const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
          if (!step) return;
          event.preventDefault();
          pick(CLOSET_TABS[(CLOSET_TABS.indexOf(tab) + step + CLOSET_TABS.length) % CLOSET_TABS.length]!);
        }}
      >
        {CLOSET_TABS.map((id) => (
          <button
            key={id}
            ref={(node) => {
              if (node) tabRefs.current.set(id, node);
              else tabRefs.current.delete(id);
            }}
            type="button"
            role="tab"
            id={`${tabIds}-${id}`}
            className={tab === id ? "beda-closet-tab is-active" : "beda-closet-tab"}
            data-testid={`beda-closet-tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`${tabIds}-panel`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
          >
            {t(`game.shop.tabs.${id}`)}
          </button>
        ))}
      </div>
      <div
        className="beda-wardrobe-scroll"
        role="tabpanel"
        id={`${tabIds}-panel`}
        aria-labelledby={`${tabIds}-${tab}`}
        data-tab={tab}
      >
        {closetLoading ? (
          <BedaWardrobeSkeleton />
        ) : tab === "seeds" ? (
          <SeedBagLoader
            embedded
            locale={locale}
            onClose={() => pick("mine")}
            onPlant={async (typeKey) => {
              await onPlantSeed?.(typeKey);
            }}
          />
        ) : (
          <>
            {shown.length > 0 ? (
              <div className="beda-picks">
                {shown.map((item) => (
                  <ClosetCard
                    key={`${item.source}:${item.id}`}
                    item={item}
                    selected={closetWearing(item, preview, tried)}
                    wearing={closetWearing(item, worn, loadout)}
                    rarity={rarity.get(item.id)}
                    onPick={() => {
                      const next = closetTry(item, preview, patch, loadout);
                      onTry(next.look, next.patch);
                    }}
                  />
                ))}
              </div>
            ) : (
              <p className="beda-closet-empty" data-testid="beda-closet-empty">
                {t(tab === "sets" ? "game.closet.emptySets" : "game.closet.emptyAccessories")}
              </p>
            )}
            {tab === "mine" ? <p className="beda-note">{t("game.tryNote")}</p> : null}
          </>
        )}
      </div>
      {closetLoading || tab === "seeds" ? null : (
        <div className="beda-wear-bar">
          <button type="button" className="beda-wear" data-testid="beda-wear" disabled={saved} onClick={onWear}>
            {saved ? t("game.wearing") : t("game.wear")}
          </button>
        </div>
      )}
    </section>
  );
}

/**
 * Only the tree-box rate card names a rarity. A piece it does not list gets no
 * badge.
 */
function useGiftRarity(enabled: boolean): Map<string, { key: string; name: string }> {
  const rates = useQuery<GiftRateCard[]>({
    queryKey: ["mascot", "gift-rates"],
    queryFn: () => getGiftRates(),
    enabled,
    staleTime: 5 * 60_000,
    retry: false,
  });
  const out = new Map<string, { key: string; name: string }>();
  for (const card of rates.data ?? []) {
    for (const prize of card.prizes) {
      if (!prize.rarityName) continue;
      for (const piece of prize.items) out.set(piece.id, { key: prize.rarity, name: prize.rarityName });
    }
  }
  return out;
}

function ClosetCard({
  item,
  selected,
  wearing,
  rarity,
  onPick,
}: {
  item: ClosetItem;
  selected: boolean;
  wearing: boolean;
  rarity?: { key: string; name: string };
  onPick: () => void;
}) {
  const t = useTranslations("mascot");
  const tagsId = useId();
  const name = item.name || t(`game.look.${item.id}`);
  const note =
    item.note === "preview"
      ? t("game.tree.preview")
      : item.note === "male-clip"
        ? t("game.closet.maleClip")
        : item.note === "decor"
          ? t("game.closet.decor")
          : null;
  const testId =
    item.source === "gift"
      ? `beda-gift-wear-${item.id}`
      : item.source === "tree"
        ? `beda-tree-gift-${item.id}`
        : `beda-closet-${item.id}`;
  const body = (
    <>
      <ClosetArt thumb={item.thumb} />
      <span className="beda-pick-name">{name}</span>
      <span className="beda-pick-tags" id={tagsId}>
        {wearing ? (
          <span className="beda-wearing-badge" data-testid="beda-wearing-badge">
            {t("game.wearing")}
          </span>
        ) : null}
        {rarity ? (
          <span className="beda-rarity-badge" data-testid="beda-rarity-badge" data-rarity={rarity.key}>
            {rarity.name}
          </span>
        ) : null}
        {note ? <small>{note}</small> : null}
      </span>
    </>
  );
  if (item.note === "preview" || item.note === "male-clip" || item.slot === "always") {
    return (
      <div className="beda-pick is-preview" data-testid={testId} data-wearing={wearing ? "true" : "false"}>
        {body}
      </div>
    );
  }
  return (
    <button
      type="button"
      className={selected ? "beda-pick is-on" : "beda-pick"}
      data-testid={testId}
      data-wearing={wearing ? "true" : "false"}
      aria-label={name}
      aria-describedby={tagsId}
      aria-pressed={selected}
      onClick={onPick}
    >
      {body}
    </button>
  );
}

function ClosetArt({ thumb }: { thumb: ClosetThumb }) {
  const ref = useRef<HTMLImageElement>(null);
  const [ready, setReady] = useState(false);
  const src = thumb.kind === "bubble" ? "" : thumb.src;

  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth > 0) setReady(true);
  }, [src]);

  if (thumb.kind === "bubble") {
    const colour = bubbleColour(thumb.colourId);
    return (
      <span className="beda-pick-art is-bubble" aria-hidden>
        <span style={{ background: colour?.background, borderColor: colour?.border }} />
      </span>
    );
  }
  const crop =
    thumb.kind === "crop"
      ? {
          width: `${(220 / thumb.box.size) * 100}%`,
          left: `${(-thumb.box.x / thumb.box.size) * 100}%`,
          top: `${(-thumb.box.y / thumb.box.size) * 100}%`,
        }
      : undefined;
  return (
    <span className={`beda-pick-art is-${thumb.kind}${ready ? "" : " is-loading"}`}>
      <span className="beda-pick-skel" aria-hidden />
      <img
        ref={ref}
        src={thumb.src}
        alt=""
        loading="eager"
        decoding="async"
        style={crop}
        onLoad={() => setReady(true)}
        onError={() => setReady(true)}
      />
    </span>
  );
}
