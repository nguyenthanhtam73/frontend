import type { BeDaGender } from "@/lib/mascot/model";

export const BEDA_MASCOT_GENDER_PREFIX = "beda-mascot-gender:";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function mascotGenderStorageKey(userId: string): string {
  return `${BEDA_MASCOT_GENDER_PREFIX}${userId.trim()}`;
}

export function readCachedMascotGender(
  storage: Pick<Storage, "getItem">,
  userId: string | null | undefined,
): BeDaGender | null {
  try {
    const id = userId?.trim();
    if (!id) return null;
    const raw = storage.getItem(mascotGenderStorageKey(id));
    if (raw === "male" || raw === "female") return raw;
    return null;
  } catch {
    return null;
  }
}

export function writeCachedMascotGender(
  storage: Store,
  userId: string | null | undefined,
  gender: BeDaGender | null,
): void {
  try {
    const id = userId?.trim();
    if (!id) return;
    const key = mascotGenderStorageKey(id);
    if (gender !== "male" && gender !== "female") {
      storage.removeItem(key);
      return;
    }
    storage.setItem(key, gender);
  } catch {
    /* private mode / quota */
  }
}

/** Hide the figure until GET /me/mascot resolves when there is no cached gender yet. */
export function shouldDeferMascotFigure(input: {
  hasAuth: boolean;
  isPending: boolean;
  data: unknown;
  cachedGender: BeDaGender | null;
}): boolean {
  return input.hasAuth && input.isPending && input.data === undefined && input.cachedGender == null;
}