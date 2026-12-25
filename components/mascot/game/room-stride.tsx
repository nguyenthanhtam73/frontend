"use client";

import { BeDaFigure } from "@/components/mascot/be-da-figure";
import type { GameDress } from "@/lib/mascot/game/look";
import type { BeDaView } from "@/lib/mascot/model";
import { cn } from "@/lib/utils";

/**
 * One Bé Da, drawn as feet plus an upright body so the legs can step
 * without tilting or stretching the short sleeves.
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
}: {
  view: BeDaView;
  locale: string;
  dress: GameDress | null;
  standby?: boolean;
  waking?: boolean;
}) {
  const shared = { view, locale, dress, crowd: true as const, marks: true as const, className: "w-full" };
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
        </div>
        <div className="beda-stride-arms">
          <BeDaFigure {...shared} parts="arms" blink={false} />
        </div>
      </div>
    </div>
  );
}
