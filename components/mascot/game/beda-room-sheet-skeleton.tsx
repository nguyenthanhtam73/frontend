/** Shared skeleton blocks for in-room popup sheets (stable layout while data loads). */

export function BedaJournalFormSkeleton() {
  return (
    <div className="beda-sheet-skeleton beda-sheet-skeleton-journal" data-testid="beda-journal-skeleton">
      <span className="beda-sheet-skeleton-label" />
      <div className="beda-sheet-skeleton-chips" aria-hidden>
        {CHIP_PLACEHOLDERS.map((key) => (
          <span key={key} className="beda-sheet-skeleton-chip" />
        ))}
      </div>
      <span className="beda-sheet-skeleton-toggle" />
      <span className="beda-sheet-skeleton-label is-short" />
      <span className="beda-sheet-skeleton-note" />
    </div>
  );
}

export function BedaRoutineFormSkeleton() {
  return (
    <div className="beda-sheet-skeleton beda-sheet-skeleton-routine" data-testid="beda-routine-skeleton">
      <span className="beda-sheet-skeleton-tabs" />
      {STEP_ROWS.map((key) => (
        <span key={key} className="beda-sheet-skeleton-row" />
      ))}
    </div>
  );
}

export function BedaCabinetListSkeleton() {
  return (
    <div className="beda-sheet-skeleton beda-sheet-skeleton-cabinet" data-testid="beda-cabinet-skeleton">
      {ROW_KEYS.map((key) => (
        <span key={key} className="beda-sheet-skeleton-row is-tall" />
      ))}
    </div>
  );
}

export function BedaProgressBodySkeleton() {
  return (
    <div className="beda-sheet-skeleton beda-sheet-skeleton-progress" data-testid="beda-progress-skeleton">
      <span className="beda-sheet-skeleton-label" />
      <span className="beda-sheet-skeleton-photo" />
      <span className="beda-sheet-skeleton-bar" />
      <span className="beda-sheet-skeleton-bar is-short" />
    </div>
  );
}

export function BedaHallListSkeleton() {
  return (
    <div className="beda-sheet-skeleton beda-sheet-skeleton-hall" data-testid="beda-hall-skeleton" aria-hidden>
      {HALL_ROWS.map((key) => (
        <span key={key} className="beda-sheet-skeleton-row is-hall" />
      ))}
    </div>
  );
}

export function BedaMissionSkeleton() {
  return (
    <div className="beda-sheet-skeleton beda-sheet-skeleton-mission" data-testid="beda-mission-skeleton">
      <span className="beda-sheet-skeleton-label" />
      {STEP_ROWS.map((key) => (
        <span key={key} className="beda-sheet-skeleton-row" />
      ))}
    </div>
  );
}

export function BedaWardrobeSkeleton() {
  return (
    <div className="beda-sheet-skeleton beda-sheet-skeleton-wardrobe" data-testid="beda-wardrobe-skeleton">
      <span className="beda-sheet-skeleton-label" />
      <div className="beda-sheet-skeleton-grid">
        {GRID_KEYS.map((key) => (
          <span key={key} className="beda-sheet-skeleton-tile" />
        ))}
      </div>
    </div>
  );
}

export function SeedBagSkeleton() {
  return (
    <div className="beda-sheet-skeleton beda-sheet-skeleton-seed" data-testid="beda-seed-skeleton">
      <span className="beda-sheet-skeleton-row is-short" />
      <SeedBagActionSkeleton />
      <div className="beda-sheet-skeleton-grid beda-sheet-skeleton-grid-seed">
        {GRID_KEYS.map((key) => (
          <span key={key} className="beda-sheet-skeleton-tile is-seed" />
        ))}
      </div>
    </div>
  );
}

export function BedaRoomQuestSkeleton() {
  return (
    <div className="beda-sheet-skeleton beda-sheet-skeleton-room-quest" data-testid="beda-room-quest-skeleton" aria-hidden>
      <span className="beda-sheet-skeleton-label" />
      <span className="beda-sheet-skeleton-bar" />
      <div className="beda-sheet-skeleton-grid beda-sheet-skeleton-grid-chest">
        {GRID_KEYS.map((key) => (
          <span key={key} className="beda-sheet-skeleton-tile is-chest" />
        ))}
      </div>
    </div>
  );
}

export function BedaRoomTodaySkeleton() {
  return (
    <ul className="beda-sheet-skeleton beda-sheet-skeleton-room-today" data-testid="beda-room-today-skeleton" aria-hidden>
      {ROW_KEYS.map((key) => (
        <li key={key}>
          <span className="beda-sheet-skeleton-row is-tall" />
        </li>
      ))}
    </ul>
  );
}

export function BedaStreakBoardSkeleton() {
  return (
    <ol className="beda-sheet-skeleton beda-sheet-skeleton-board" data-testid="beda-board-skeleton" aria-hidden>
      {ROW_KEYS.map((key) => (
        <li key={key}>
          <span className="beda-sheet-skeleton-row is-board" />
        </li>
      ))}
    </ol>
  );
}

function SeedBagActionSkeleton() {
  return (
    <div className="beda-sheet-skeleton-seed-actions" aria-hidden>
      <span className="beda-sheet-skeleton-chip is-wide" />
      <span className="beda-sheet-skeleton-chip is-wide" />
    </div>
  );
}

const CHIP_PLACEHOLDERS = ["c0", "c1", "c2", "c3", "c4", "c5", "c6", "c7"] as const;
const STEP_ROWS = ["s0", "s1", "s2", "s3"] as const;
const ROW_KEYS = ["r0", "r1", "r2"] as const;
const HALL_ROWS = ["h0", "h1", "h2", "h3", "h4"] as const;
const GRID_KEYS = ["g0", "g1", "g2", "g3", "g4", "g5"] as const;