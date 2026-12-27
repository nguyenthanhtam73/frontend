"use client";

import { memo, useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { isWinningCell, type CaroMatch, type CaroPoint, type CaroStone } from "@/lib/mascot/game/caro";

const STONE = {
  x: { main: "#53B896", deep: "#2F8166", shine: "#C6F1E0" },
  o: { main: "#F18C7E", deep: "#C25548", shine: "#FFD9D2" },
} as const;

export function CaroPiece({ stone, ghost = false }: { stone: CaroStone; ghost?: boolean }) {
  const colour = STONE[stone];
  const shape =
    stone === "x" ? <path d="M8 8 L24 24 M24 8 L8 24" /> : <circle cx="16" cy="16" r="9.4" />;
  return (
    <svg
      className={ghost ? "beda-caro-piece is-ghost" : "beda-caro-piece"}
      data-stone={stone}
      viewBox="0 0 32 32"
      fill="none"
      strokeLinecap="round"
      aria-hidden
    >
      <g stroke="rgba(94,62,30,0.28)" strokeWidth="6.4" transform="translate(0.6 2.2)">
        {shape}
      </g>
      <g stroke={colour.deep} strokeWidth="6.4">
        {shape}
      </g>
      <g stroke={colour.main} strokeWidth="4.8" transform="translate(-0.2 -0.6)">
        {shape}
      </g>
      <g stroke={colour.shine} strokeWidth="1.3" transform="translate(-0.9 -1.6)" opacity="0.9">
        {stone === "x" ? <path d="M9 9 L14 14 M23 9 L20 12" /> : <path d="M9 13 Q11 7.6 17 7.4" />}
      </g>
    </svg>
  );
}

/** Gold flame-and-scale filigree for one corner of the Boss frame. */
function Filigree({ corner }: { corner: "tl" | "tr" | "bl" | "br" }) {
  return (
    <svg className={`beda-caro-filigree is-${corner}`} viewBox="0 0 48 48" aria-hidden>
      <path
        d="M3 45 V14 Q3 3 14 3 H45 Q34 6 30 12 Q38 10 40 14 Q30 14 26 19 Q31 20 31 24 Q22 21 19 26 Q14 31 14 38 Q11 32 12 27 Q7 33 8 40 Z"
        fill="#E8BC52"
        stroke="#7A5210"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M8 16 q4 -2 4 -8 q3 4 0 9 M16 10 q5 -1 7 -5 q1 5 -5 8" fill="none" stroke="#FFF0BE" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="10" cy="10" r="3.4" fill="#C2412D" stroke="#FFF0BE" strokeWidth="1.2" />
    </svg>
  );
}

/**
 * The 10×10 board. With `twoTap` on, the first tap only marks the square and a
 * second tap on the same square places the stone.
 */
export const CaroBoard = memo(function CaroBoard({
  match,
  pendingCell,
  playable,
  twoTap,
  onPlace,
}: {
  match: CaroMatch;
  pendingCell: CaroPoint | null;
  playable: boolean;
  twoTap: boolean;
  onPlace: (row: number, col: number) => void;
}) {
  const t = useTranslations("mascot");
  const [aimed, setAimed] = useState<CaroPoint | null>(null);
  useEffect(() => setAimed(null), [match.matchId, match.moveCount, twoTap, playable]);
  const boss = match.isBossMatch;

  function tap(row: number, col: number) {
    if (!playable || match.board[row]?.[col] !== "") return;
    if (twoTap && !(aimed && aimed.row === row && aimed.col === col)) {
      setAimed({ row, col });
      return;
    }
    setAimed(null);
    onPlace(row, col);
  }

  return (
    <div
      className={boss ? "beda-caro-frame is-boss" : "beda-caro-frame"}
      data-testid="beda-caro-board"
      data-boss={boss ? "true" : "false"}
    >
      {boss ? (
        <>
          <Filigree corner="tl" />
          <Filigree corner="tr" />
          <Filigree corner="bl" />
          <Filigree corner="br" />
        </>
      ) : null}
      <div className="beda-caro-grid" role="grid" data-playable={playable ? "true" : "false"}>
        {match.board.map((line, row) => (
          <div className="beda-caro-row" role="row" key={row}>
            {line.map((cell, col) => {
              const last = match.lastMove?.row === row && match.lastMove.col === col;
              const win = isWinningCell(match, row, col);
              const pending = pendingCell?.row === row && pendingCell.col === col;
              const aim = aimed?.row === row && aimed.col === col;
              const ghost = cell === "" && (pending || aim);
              return (
                <button
                  key={col}
                  type="button"
                  role="gridcell"
                  className={[
                    "beda-caro-cell",
                    win ? "is-win" : "",
                    aim ? "is-aimed" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  data-testid={`beda-caro-cell-${row}-${col}`}
                  data-stone={cell}
                  aria-label={t("game.caro.match.cell", {
                    row: row + 1,
                    col: col + 1,
                    stone: cell ? cell.toUpperCase() : t("game.caro.match.empty"),
                  })}
                  aria-disabled={!playable || cell !== ""}
                  onClick={() => tap(row, col)}
                >
                  {cell ? <CaroPiece stone={cell} /> : null}
                  {ghost ? <CaroPiece stone={match.you} ghost /> : null}
                  {last ? <span className="beda-caro-last" data-testid="beda-caro-last" aria-hidden /> : null}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
});
