export type PhongJournalPreview = "form" | "today";

export type PhongCabinetPreview = "list" | "empty" | "add" | "error";

export type PhongProgressPreview = "populated" | "single" | "empty" | "error";

export type PhongDevParams = {
  state: "empty" | "filled";
  open: boolean;
  initiallyEdit: boolean;
  theme: "light" | "dark";
  width: number | null;
  height: number | null;
  journalOpen: boolean;
  journalPreview: PhongJournalPreview;
  cabinetOpen: boolean;
  cabinetPreview: PhongCabinetPreview;
  progressOpen: boolean;
  progressPreview: PhongProgressPreview;
  /** Show a speech bubble on room dev shots (iPad QA). */
  speechBubble: boolean;
  /** Open Phòng bạn bè instead of the care room (screenshot QA). */
  spaOpen: boolean;
  /** Selected guest on the friend card when `spaOpen` is true. */
  spaFriendId: string;
  /** Admin reset pill on the home room (screenshot QA). */
  admin: boolean;
  /** Stand near the front of the DaDiary tree pot (screenshot QA). */
  spaNearTree: boolean;
};

export const PHONG_DEV_DEFAULTS: PhongDevParams = {
  state: "empty",
  open: false,
  initiallyEdit: false,
  theme: "light",
  width: null,
  height: null,
  journalOpen: false,
  journalPreview: "form",
  cabinetOpen: false,
  cabinetPreview: "list",
  progressOpen: false,
  progressPreview: "populated",
  speechBubble: false,
  spaOpen: false,
  spaFriendId: "",
  admin: false,
  spaNearTree: false,
};

/** Parse `/dev/phong` query from Next `searchParams`. */
export function phongDevParamsFromSearch(
  searchParams: Record<string, string | string[] | undefined>,
): PhongDevParams {
  const get = (key: string): string | undefined => {
    const raw = searchParams[key];
    if (typeof raw === "string") return raw;
    if (Array.isArray(raw)) return raw[0];
    return undefined;
  };
  const w = get("w");
  const h = get("h");
  const journalRaw = get("journal");
  const journalPreview: PhongJournalPreview =
    journalRaw === "today" ? "today" : "form";
  const cabinetRaw = get("cabinet");
  const cabinetPreview: PhongCabinetPreview =
    cabinetRaw === "empty"
      ? "empty"
      : cabinetRaw === "add"
        ? "add"
        : cabinetRaw === "error"
          ? "error"
          : "list";
  const progressRaw = get("progress");
  const progressPreview: PhongProgressPreview =
    progressRaw === "single"
      ? "single"
      : progressRaw === "empty"
        ? "empty"
        : progressRaw === "error"
          ? "error"
          : "populated";
  return {
    state: get("routine") === "filled" ? "filled" : "empty",
    open: get("open") === "1" || get("sheet") === "1",
    initiallyEdit: get("edit") === "1",
    theme: get("theme") === "dark" ? "dark" : "light",
    width: w && !Number.isNaN(Number(w)) ? Number(w) : null,
    height: h && !Number.isNaN(Number(h)) ? Number(h) : null,
    journalOpen: get("journalOpen") === "1",
    journalPreview,
    cabinetOpen: get("cabinetOpen") === "1",
    cabinetPreview,
    progressOpen: get("progressOpen") === "1",
    progressPreview,
    speechBubble: get("bubble") === "1" || get("speech") === "1",
    spaOpen: get("spa") === "1",
    spaFriendId:
      get("friend") === "1" ? "tra-sua" : typeof get("friend") === "string" && get("friend") !== "0" ? get("friend")! : "",
    admin: get("admin") === "1",
    spaNearTree: get("nearTree") === "1",
  };
}