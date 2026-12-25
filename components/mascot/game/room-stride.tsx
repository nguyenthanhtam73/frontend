"use client";

import type { ReactNode } from "react";

import { BeDaFigure } from "@/components/mascot/be-da-figure";
import type { GameDress } from "@/lib/mascot/game/look";
import { roomStageSeated, type RoomStage } from "@/lib/mascot/game/room-view";
import type { BeDaView } from "@/lib/mascot/model";
import { cn } from "@/lib/utils";

/**
 * One Bé Da, drawn as feet plus an upright body so the legs can step
 * without tilting or stretching the short sleeves. The private room, the spa,
 * and the DOM lobby all walk this figure.
 *
 * With `stage` (private room only) she wears that missed-day mood, and its
 * props travel beside her without turning with her.
 */
export function RoomStride({
  view,
  locale,
  dress,
  stage = null,
  marks = true,
  imageLoading,
  overlay,
}: {
  view: BeDaView;
  locale: string;
  dress: GameDress | null;
  stage?: RoomStage | null;
  /** Skin marks. Other people's figures leave them out. */
  marks?: boolean;
  imageLoading?: "eager" | "lazy";
  /** A full 220×250 layer worn on the face, so it bobs and turns with her. */
  overlay?: ReactNode;
}) {
  const shared = {
    view,
    locale,
    dress,
    crowd: stage == null,
    draw: stage == null ? ("all" as const) : ("character" as const),
    marks,
    imageLoading,
    className: "w-full",
  };
  const seated = stage != null && roomStageSeated(stage);
  return (
    <div
      className={cn("beda-stride", stage && "is-stage", seated && "is-seated")}
      data-stage={stage ?? undefined}
    >
      <div className="beda-turn">
        {seated ? null : (
          <>
            <div className="beda-stride-leg is-l">
              <BeDaFigure {...shared} parts="body" blink={false} />
            </div>
            <div className="beda-stride-leg is-r">
              <BeDaFigure {...shared} parts="body" blink={false} />
            </div>
          </>
        )}
        <div className={seated ? "beda-stride-whole" : "beda-stride-body"}>
          <BeDaFigure {...shared} parts="body" />
          {overlay}
        </div>
        <div className="beda-stride-arms">
          <BeDaFigure {...shared} parts="arms" blink={false} />
        </div>
      </div>
      {stage ? (
        <div className="beda-stage-scenery" data-testid="beda-stage-scenery">
          <BeDaFigure {...shared} draw="scenery" parts="body" blink={false} />
        </div>
      ) : null}
    </div>
  );
}
