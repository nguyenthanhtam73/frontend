"use client";

import type { ReactNode } from "react";

import { BeDaFigure } from "@/components/mascot/be-da-figure";
import type { GameDress } from "@/lib/mascot/game/look";
import type { BeDaView } from "@/lib/mascot/model";
import { cn } from "@/lib/utils";

/**
 * One Bé Da, drawn as feet plus an upright body so the legs can step
 * without tilting or stretching the short sleeves. The private room, the spa,
 * and the DOM lobby all walk this figure.
 *
 * `standby` keeps a hidden, already-decoded copy behind the sleeping figure so
 * waking swaps instantly.
 */
export function RoomStride({
  view,
  locale,
  dress,
  standby = false,
  waking = false,
  marks = true,
  imageLoading,
  overlay,
}: {
  view: BeDaView;
  locale: string;
  dress: GameDress | null;
  standby?: boolean;
  waking?: boolean;
  /** Skin marks. Other people's figures leave them out. */
  marks?: boolean;
  imageLoading?: "eager" | "lazy";
  /** A full 220×250 layer worn on the face, so it bobs and turns with her. */
  overlay?: ReactNode;
}) {
  const shared = { view, locale, dress, crowd: true as const, marks, imageLoading, className: "w-full" };
  return (
    <div className={cn("beda-stride", standby && "is-standby", waking && "is-waking")} aria-hidden={standby || undefined}>
      <div className="beda-turn">
        <div className="beda-stride-leg is-l">
          <BeDaFigure {...shared} parts="body" blink={false} />
        </div>
        <div className="beda-stride-leg is-r">
          <BeDaFigure {...shared} parts="body" blink={false} />
        </div>
        <div className="beda-stride-body">
          <BeDaFigure {...shared} parts="body" />
          {overlay}
        </div>
        <div className="beda-stride-arms">
          <BeDaFigure {...shared} parts="arms" blink={false} />
        </div>
      </div>
    </div>
  );
}
