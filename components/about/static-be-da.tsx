/* eslint-disable @next/next/no-img-element -- stacked transparent art layers, served as-is like the game figure */
import { Fragment } from "react";

import { idleSleeves } from "@/lib/mascot/game/sheet-arms";
import { mascotStack, type StackLayer } from "@/lib/mascot/layers";
import {
  defaultSnapshot,
  permanentItem,
  resolveBeDaView,
  type BeDaGender,
} from "@/lib/mascot/model";
import { cn } from "@/lib/utils";

export type BeDaLook = {
  mood?: string;
  missedDays?: number;
  glowLevel?: number;
  gender?: BeDaGender;
  outfit?: string;
  hat?: string;
  glasses?: string;
  held?: string;
  accessories?: string[];
};

/** Blink and yawn need the game's timers. */
const TIMED_SLOTS = new Set(["fx-eyelids", "fx-yawn"]);

export function beDaLayers(look: BeDaLook, locale: string): StackLayer[] {
  const base = defaultSnapshot();
  const view = resolveBeDaView({
    snapshot: {
      ...base,
      mood: look.mood ?? "happy",
      glowLevel: look.glowLevel ?? 1,
      gender: look.gender ?? null,
      loadout: {
        ...base.loadout,
        roomItems: [],
        outfit: look.outfit ? permanentItem(look.outfit) : base.loadout.outfit,
        hat: look.hat,
        glasses: look.glasses,
        held: look.held,
        accessories: look.accessories?.map(permanentItem) ?? base.loadout.accessories,
      },
    },
    missedDays: look.missedDays ?? 0,
    sessionHappy: false,
    locale,
  });
  return mascotStack(view, { locale }).filter((layer) => !TIMED_SLOTS.has(layer.slot));
}

/** Bé Da drawn from the game's own layers, as plain server HTML. */
export function StaticBeDa({
  look = {},
  locale,
  eager = false,
  breathe = false,
  className,
}: {
  look?: BeDaLook;
  locale: string;
  eager?: boolean;
  breathe?: boolean;
  className?: string;
}) {
  const layers = beDaLayers(look, locale);
  const hasArms = layers.some((layer) => layer.slot === "arms");
  const loading = eager ? "eager" : "lazy";
  return (
    <span aria-hidden className={cn("bd-figure relative block aspect-[220/250]", className)}>
      <span className={cn("absolute inset-0", breathe && "bd-breathe")}>
        {layers.map((layer) => {
          const sleeves =
            layer.slot === "outfit" && !hasArms && /\/outfits\/outfit_/.test(layer.src)
              ? idleSleeves(layer.src)
              : null;
          return (
            <Fragment key={`${layer.slot}:${layer.src}`}>
              <img
                src={layer.src}
                alt=""
                data-slot={layer.slot}
                loading={loading}
                decoding="async"
                className="pointer-events-none absolute inset-0 h-full w-full"
                style={{ opacity: layer.opacity }}
              />
              {sleeves ? (
                <>
                  <img
                    src={sleeves.src}
                    alt=""
                    loading={loading}
                    decoding="async"
                    className="bd-sleeve"
                    style={{ transform: `rotate(${sleeves.right}deg)` }}
                  />
                  <span className="bd-sleeve-mirror">
                    <img
                      src={sleeves.src}
                      alt=""
                      loading={loading}
                      decoding="async"
                      className="bd-sleeve"
                      style={{ transform: `rotate(${sleeves.left}deg)` }}
                    />
                  </span>
                </>
              ) : null}
            </Fragment>
          );
        })}
      </span>
    </span>
  );
}
