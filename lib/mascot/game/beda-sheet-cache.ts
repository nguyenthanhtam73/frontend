const memory = new Map<string, unknown>();

/** Scope cached in-room sheet data to the signed-in user (or guest). */
export function bedaSheetUserScope(userId?: string | null): string {
  return userId ?? "guest";
}

export function readBedaSheetMemoryCache<T>(namespace: string, scope: string): T | undefined {
  return memory.get(`${namespace}:${scope}`) as T | undefined;
}

export function writeBedaSheetMemoryCache<T>(namespace: string, value: T, scope: string): void {
  memory.set(`${namespace}:${scope}`, value);
}

export function clearBedaSheetMemoryCaches(): void {
  memory.clear();
}

export const BEDA_SHEET_CACHE = {
  journalProgress: "beda-journal-progress",
  routineToday: "beda-routine-today",
  skinProfile: "beda-skin-profile",
  wardrobeList: "beda-wardrobe-list",
  progressTimeline: (range: string) => `beda-progress-${range}`,
} as const;

/** True when the query has no resolved payload yet (show skeleton, not a one-line spinner). */
export function bedaSheetAwaitingFirstPayload(data: unknown, loadError: boolean): boolean {
  return !loadError && data === undefined;
}