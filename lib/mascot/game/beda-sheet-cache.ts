const memory = new Map<string, unknown>();

/** User id for in-memory sheet cache; null until auth user is resolved (never `"guest"`). */
export function bedaSheetUserScope(userId?: string | null): string | null {
  const id = userId?.trim();
  return id ? id : null;
}

export function readBedaSheetMemoryCache<T>(namespace: string, scope: string | null): T | undefined {
  if (!scope) return undefined;
  return memory.get(`${namespace}:${scope}`) as T | undefined;
}

export function writeBedaSheetMemoryCache<T>(namespace: string, value: T, scope: string | null): void {
  if (!scope) return;
  memory.set(`${namespace}:${scope}`, value);
}

export function clearBedaSheetMemoryCaches(): void {
  memory.clear();
}

/** Clears per-user in-memory Bé Da sheet caches (logout / account switch). */
export const clearBedaSheetCache = clearBedaSheetMemoryCaches;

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