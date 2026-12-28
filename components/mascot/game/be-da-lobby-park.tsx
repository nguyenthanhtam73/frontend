import { LOBBY_DECOR, LOBBY_GROUND } from "@/lib/mascot/game/lobby-park";
import { LOBBY_PARK_SPRITES } from "@/lib/mascot/game/lobby-park-dom";

/** The painted park without a canvas. Fills the square lobby world. */
export function BeDaLobbyPark() {
  return (
    <div className="beda-park" data-testid="beda-park" aria-hidden>
      <div className="beda-ground" />
      <img className="beda-park-ground" src={LOBBY_GROUND.src} alt="" draggable={false} />
      {LOBBY_PARK_SPRITES.map((sprite) => (
        <i
          key={sprite.key}
          className={`beda-park-piece is-${sprite.kind}${sprite.sway ? " is-sway" : ""}`}
          data-frame={sprite.frame}
          style={{ ...sprite.style, backgroundImage: `url("${LOBBY_DECOR}")` }}
        />
      ))}
    </div>
  );
}
