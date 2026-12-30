import type { CoachPhotoEvidenceKind } from "@/lib/check-in/coach-evidence";
import { toPublicCopy } from "@/lib/check-in/public-copy";
import type { CoachZoneNoteDTO } from "@/lib/types/skin-check";

/** Zone ids the photo check-in coach actually emits (backend checkInZones). */
const ZONE_LABEL_KEY = {
  forehead: "zoneForehead",
  nose: "zoneNose",
  left_cheek: "zoneLeftCheek",
  right_cheek: "zoneRightCheek",
  chin: "zoneChin",
  around_mouth: "zoneAroundMouth",
  jawline: "zoneJawline",
  under_eyes: "zoneUnderEyes",
  neck: "zoneNeck",
  other: "zoneOther",
} as const;

export type CoachZoneLabelKey = (typeof ZONE_LABEL_KEY)[keyof typeof ZONE_LABEL_KEY];

/** Labels when `analysis.coach.cheek_side_known` is false. */
export const CHEEK_UNKNOWN_LABEL_KEY = {
  area: "zoneCheekArea",
  one: "zoneCheekOne",
  other: "zoneCheekOther",
  both: "zoneCheekBoth",
} as const;

export type CoachCheekUnknownLabelKey =
  (typeof CHEEK_UNKNOWN_LABEL_KEY)[keyof typeof CHEEK_UNKNOWN_LABEL_KEY];

export type CoachZoneDisplayLabelKey = CoachZoneLabelKey | CoachCheekUnknownLabelKey;

const SEVERITY_LABEL_KEY = {
  mild: "severityMild",
  moderate: "severityModerate",
  pronounced: "severityPronounced",
} as const;

export type CoachSeverityLabelKey =
  (typeof SEVERITY_LABEL_KEY)[keyof typeof SEVERITY_LABEL_KEY];

export type ScoreNoteKey = "overall" | "hydration" | "clarity" | "barrier";

const MAX_ZONE_NOTES = 5;
const MAX_CLARIFY_ITEMS = 3;

export type VisibleZoneNote = {
  zone: string;
  note: string;
  labelKey: CoachZoneDisplayLabelKey | null;
  severityKey: CoachSeverityLabelKey | null;
};

function isCheekZoneId(zone: string): boolean {
  const z = zone.toLowerCase();
  return z === "left_cheek" || z === "right_cheek";
}

/** left_cheek before right_cheek; other zones keep API order. */
export function reorderCheekSideUnknownDrafts(drafts: DraftZoneNote[]): DraftZoneNote[] {
  const left = drafts.find((d) => d.zone.toLowerCase() === "left_cheek");
  const right = drafts.find((d) => d.zone.toLowerCase() === "right_cheek");
  const cheekBlock: DraftZoneNote[] = [];
  if (left) cheekBlock.push(left);
  if (right) cheekBlock.push(right);
  if (cheekBlock.length === 0) return drafts;

  const out: DraftZoneNote[] = [];
  let inserted = false;
  for (const d of drafts) {
    const z = d.zone.toLowerCase();
    if (z === "left_cheek" || z === "right_cheek") {
      if (!inserted) {
        out.push(...cheekBlock);
        inserted = true;
      }
      continue;
    }
    out.push(d);
  }
  if (!inserted) out.push(...cheekBlock);
  return out;
}

export function unknownCheekLabelKey(
  zone: string,
  cheekCardCount: number,
): CoachCheekUnknownLabelKey {
  if (cheekCardCount <= 1) return CHEEK_UNKNOWN_LABEL_KEY.area;
  const z = zone.toLowerCase();
  if (z === "left_cheek") return CHEEK_UNKNOWN_LABEL_KEY.one;
  if (z === "right_cheek") return CHEEK_UNKNOWN_LABEL_KEY.other;
  return CHEEK_UNKNOWN_LABEL_KEY.area;
}

export function hasLeadingZoneLabel(note: string, label: string): boolean {
  return stripLeadingZoneLabel(note, label) !== note;
}

const OTHER_CHEEK_LEAD_RE =
  /^the other\s+(?=(?:looks?|is|are|was|were|has|have|had|seems?|appears?|shows?|feels?|gets?|stays?|remains?)\b)/i;

/** Strip generic cheek card titles from coach note text (VI + EN). */
export function stripCheekUnknownNotePrefixes(
  note: string,
  displayLabels?: Partial<Record<CoachZoneDisplayLabelKey, string>>,
  zone?: string,
): string {
  const candidates: string[] = [];
  for (const key of Object.values(CHEEK_UNKNOWN_LABEL_KEY)) {
    const text = displayLabels?.[key];
    if (text) candidates.push(text);
  }
  candidates.push(
    "The other cheek",
    "One cheek",
    "Cheek area",
    "Vùng má",
    "Một bên má",
    "Bên còn lại",
    "Hai bên má",
  );
  const unique = [...new Set(candidates)].sort((a, b) => b.length - a.length);
  let out = note;
  for (let pass = 0; pass < 5; pass++) {
    let changed = false;
    for (const label of unique) {
      const next = stripLeadingZoneLabel(out, label);
      if (next !== out) {
        out = next;
        changed = true;
        break;
      }
    }
    if (!changed) break;
  }
  if (zone?.toLowerCase() === "right_cheek") {
    const m = out.match(OTHER_CHEEK_LEAD_RE);
    if (m) {
      const rest = out.slice(m[0].length).trimStart();
      if (/[\p{L}\p{N}]/u.test(rest)) out = capitalizeFirst(rest);
    }
  }
  return out;
}

function combineZoneNoteSentences(a: string, b: string): string {
  const left = a.trim();
  const right = b.trim();
  if (!right || left === right) return left;
  const base = left.endsWith(".") ? left.slice(0, -1) : left;
  return `${base}. ${right}`;
}

export type ClarifyBox =
  | { kind: "retake"; items: string[] }
  | { kind: "questions"; items: string[] };

function asTrimmedString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  return text ? text : undefined;
}

/** Coach prose with leaked gauges and field names removed. Blank → omit. */
function publicLine(value: string): string | undefined {
  const text = toPublicCopy(value).trim();
  return text ? text : undefined;
}

/** Known zone → i18n key. Unknown, blank, or non-string zones hide the label. */
export function coachZoneLabelKey(zone: unknown): CoachZoneLabelKey | null {
  const key = asTrimmedString(zone)?.toLowerCase() ?? "";
  if (!key || !(key in ZONE_LABEL_KEY)) return null;
  return ZONE_LABEL_KEY[key as keyof typeof ZONE_LABEL_KEY];
}

const SIGN_NOTE_PREFIXES = ["trông giống", "looks like"] as const;

/** Longest first, so a shorter acne denial does not leave the longer one behind. */
const ACNE_DENIALS = [
  "không có dấu hiệu mụn",
  "không thấy dấu hiệu mụn",
  "không thấy mụn",
  "không có mụn",
  "chưa thấy mụn",
  "chưa có mụn",
  "no sign of acne",
  "don't see acne",
  "do not see acne",
  "haven't seen acne",
  "no acne",
  "no pimples",
] as const;

/** Calm wording. «không có dấu hiệu» alone is not enough — it can introduce a problem. */
const GOOD_SKIN_PHRASES = ["mịn màng", "smooth", "no sign"] as const;

/** If any of these remain after the acne denials are removed, the note still names a problem. */
const PROBLEM_WORDS = [
  "lỗ chân lông",
  "kích ứng",
  "nốt",
  "mụn",
  "đỏ",
  "thâm",
  "sưng",
  "khô",
  "bong",
  "dầu",
  "sần",
  "chấm",
  "ửng",
  "hạt",
  "nhưng",
  "bump",
  "red",
  "pore",
  "acne",
] as const;

function includesPhrase(text: string, phrase: string): boolean {
  let from = 0;
  while (from < text.length) {
    const at = text.indexOf(phrase, from);
    if (at < 0) return false;
    const after = text[at + phrase.length] ?? "";
    if (!after || !isLetter(after)) return true;
    from = at + phrase.length;
  }
  return false;
}

function withoutAcneDenials(text: string): { rest: string; stripped: boolean } {
  let rest = text;
  let stripped = false;
  for (const phrase of ACNE_DENIALS) {
    if (!rest.includes(phrase)) continue;
    rest = rest.split(phrase).join(" ");
    stripped = true;
  }
  return { rest, stripped };
}

/**
 * A clear-skin line does not open with «Trông giống» / «Looks like».
 * Acne denials are removed first. If a problem word is still there, the
 * severity chip stays.
 */
export function isGoodSkinNote(note: string): boolean {
  const text = note.normalize("NFC").trim().toLocaleLowerCase("vi");
  if (!text) return false;
  if (SIGN_NOTE_PREFIXES.some((prefix) => text.startsWith(prefix))) return false;
  const { rest, stripped } = withoutAcneDenials(text);
  if (PROBLEM_WORDS.some((word) => rest.includes(word))) return false;
  if (GOOD_SKIN_PHRASES.some((phrase) => includesPhrase(rest, phrase) || includesPhrase(text, phrase))) {
    return true;
  }
  return stripped;
}

/** Known severity → i18n key. Unknown or non-string values stay hidden. */
export function coachSeverityLabelKey(severity: unknown): CoachSeverityLabelKey | null {
  const key = asTrimmedString(severity)?.toLowerCase() ?? "";
  if (key === "mild" || key === "moderate" || key === "pronounced") {
    return SEVERITY_LABEL_KEY[key];
  }
  return null;
}

function lowerChar(ch: string): string {
  return ch.toLocaleLowerCase("vi");
}

function isSpace(ch: string): boolean {
  return /^\s$/u.test(ch);
}

function isLetter(ch: string): boolean {
  return /^\p{L}$/u.test(ch);
}

/** Comma, colon, or a dash. A following letter is never a boundary. */
function isSeparator(ch: string): boolean {
  return ch === "," || ch === ":" || ch === "-" || ch === "–" || ch === "—";
}

function capitalizeFirst(value: string): string {
  const chars = Array.from(value);
  const first = chars[0];
  if (!first) return value;
  return first.toLocaleUpperCase("vi") + chars.slice(1).join("");
}

/**
 * Drop a leading zone label from a note, then capitalize what's left.
 * Match is NFC + lowercase and keeps diacritics. The label must be the whole
 * prefix and be followed by whitespace or , : - – —. A glued letter stays put.
 * The label alone, or nothing left after the separator, keeps the original note.
 */
export function stripLeadingZoneLabel(note: string, label: string): string {
  const noteChars = Array.from(note.normalize("NFC"));
  const labelChars = Array.from(label.normalize("NFC").trim());
  if (labelChars.length === 0 || noteChars.length <= labelChars.length) return note;
  for (let i = 0; i < labelChars.length; i++) {
    if (lowerChar(noteChars[i]!) !== lowerChar(labelChars[i]!)) return note;
  }

  let j = labelChars.length;
  const boundary = noteChars[j]!;
  if (isLetter(boundary) || (!isSpace(boundary) && !isSeparator(boundary))) return note;
  if (isSpace(boundary)) {
    while (j < noteChars.length && isSpace(noteChars[j]!)) j++;
    if (j < noteChars.length && isSeparator(noteChars[j]!)) {
      j++;
      while (j < noteChars.length && isSpace(noteChars[j]!)) j++;
    }
  } else {
    j++;
    while (j < noteChars.length && isSpace(noteChars[j]!)) j++;
  }

  const rest = noteChars.slice(j).join("");
  if (!/[\p{L}\p{N}]/u.test(rest)) return note;
  return capitalizeFirst(rest);
}

type DraftZoneNote = {
  zone: string;
  rawNote: string;
  labelKey: CoachZoneDisplayLabelKey | null;
  severityRaw: unknown;
};

function worseZoneSeverity(a: unknown, b: unknown): unknown {
  const rank: Record<string, number> = { mild: 1, moderate: 2, pronounced: 3 };
  const ka = asTrimmedString(a)?.toLowerCase() ?? "";
  const kb = asTrimmedString(b)?.toLowerCase() ?? "";
  return (rank[ka] ?? 0) >= (rank[kb] ?? 0) ? a : b;
}

/** Drop blank notes; cap at 5 after cheek merge/relabel when `cheek_side_known` is false. */
export function visibleZoneNotes(
  notes: unknown,
  displayLabels?: Partial<Record<CoachZoneDisplayLabelKey, string>>,
  options?: { cheekSideKnown?: boolean },
): VisibleZoneNote[] {
  if (!Array.isArray(notes)) return [];
  const drafts: DraftZoneNote[] = [];
  for (const raw of notes) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Partial<CoachZoneNoteDTO>;
    const rawNote = asTrimmedString(item.note);
    if (!rawNote) continue;
    const zone = asTrimmedString(item.zone) ?? "";
    drafts.push({
      zone,
      rawNote,
      labelKey: coachZoneLabelKey(zone),
      severityRaw: item.severity,
    });
  }

  const cheekUnknown = options?.cheekSideKnown === false;
  let working = cheekUnknown ? reorderCheekSideUnknownDrafts(drafts) : drafts;

  let mergedBothCheeks = false;
  if (cheekUnknown) {
    const areaLabel = asTrimmedString(displayLabels?.zoneCheekArea);
    const left = working.find((d) => d.zone.toLowerCase() === "left_cheek");
    const right = working.find((d) => d.zone.toLowerCase() === "right_cheek");
    if (
      left &&
      right &&
      areaLabel &&
      hasLeadingZoneLabel(left.rawNote, areaLabel) &&
      hasLeadingZoneLabel(right.rawNote, areaLabel)
    ) {
      mergedBothCheeks = true;
      const n1 = stripCheekUnknownNotePrefixes(left.rawNote, displayLabels, left.zone);
      const n2 = stripCheekUnknownNotePrefixes(right.rawNote, displayLabels, right.zone);
      const combined = combineZoneNoteSentences(n1, n2);
      working = working.filter((d) => d.zone.toLowerCase() !== "right_cheek");
      const li = working.findIndex((d) => d.zone.toLowerCase() === "left_cheek");
      if (li >= 0) {
        working[li] = {
          ...working[li]!,
          rawNote: combined,
          severityRaw: worseZoneSeverity(left.severityRaw, right.severityRaw),
        };
      }
    }
  }

  const cheekCardCount = working.filter((d) => isCheekZoneId(d.zone)).length;

  const out: VisibleZoneNote[] = [];
  for (const draft of working) {
    if (mergedBothCheeks && draft.zone.toLowerCase() === "right_cheek") continue;

    let labelKey: CoachZoneDisplayLabelKey | null = draft.labelKey;
    if (cheekUnknown && isCheekZoneId(draft.zone)) {
      if (mergedBothCheeks && draft.zone.toLowerCase() === "left_cheek") {
        labelKey = CHEEK_UNKNOWN_LABEL_KEY.both;
      } else if (!mergedBothCheeks) {
        labelKey = unknownCheekLabelKey(draft.zone, cheekCardCount);
      }
    }

    const stripped =
      cheekUnknown && isCheekZoneId(draft.zone)
        ? mergedBothCheeks
          ? draft.rawNote
          : stripCheekUnknownNotePrefixes(draft.rawNote, displayLabels, draft.zone)
        : (() => {
            const label = labelKey ? asTrimmedString(displayLabels?.[labelKey]) : undefined;
            return label ? stripLeadingZoneLabel(draft.rawNote, label) : draft.rawNote;
          })();

    const shown = publicLine(stripped);
    if (!shown) continue;
    out.push({
      zone: draft.zone,
      note: shown,
      labelKey,
      severityKey: isGoodSkinNote(shown) ? null : coachSeverityLabelKey(draft.severityRaw),
    });
    if (out.length >= MAX_ZONE_NOTES) break;
  }
  return out;
}

/** Sentence under one gauge. Blank, missing, or non-string → omit the line. */
export function scoreNoteText(notes: unknown, key: ScoreNoteKey): string | undefined {
  if (!notes || typeof notes !== "object" || Array.isArray(notes)) return undefined;
  const raw = asTrimmedString((notes as Partial<Record<ScoreNoteKey, unknown>>)[key]);
  return raw ? publicLine(raw) : undefined;
}

/**
 * Soft follow-up box. Shown only when there is at least one question or tip.
 * A limited or skipped photo frames the list as retake tips. A clear photo
 * keeps the "understand your skin" title even when confidence is low.
 */
export function clarifyBox(input: {
  photoKind?: CoachPhotoEvidenceKind | string;
  clarify_questions?: unknown;
  /** Ignored for the title. Accepted so a non-string value cannot throw. */
  confidence?: unknown;
} | null | undefined): ClarifyBox | null {
  if (!input || typeof input !== "object") return null;
  if (!Array.isArray(input.clarify_questions)) return null;
  const items: string[] = [];
  for (const raw of input.clarify_questions) {
    const text = asTrimmedString(raw);
    if (!text) continue;
    const cleaned = publicLine(text);
    if (!cleaned) continue;
    items.push(cleaned);
    if (items.length >= MAX_CLARIFY_ITEMS) break;
  }
  if (items.length === 0) return null;
  const retake = input.photoKind === "limited" || input.photoKind === "skip";
  return retake ? { kind: "retake", items } : { kind: "questions", items };
}

/** Locale labels for known zones, used to trim a repeated name from the note. */
export function zoneLabelMap(
  translate: (key: CoachZoneLabelKey) => string,
): Partial<Record<CoachZoneLabelKey, string>> {
  const out: Partial<Record<CoachZoneLabelKey, string>> = {};
  for (const key of Object.values(ZONE_LABEL_KEY)) {
    const text = asTrimmedString(translate(key));
    if (text) out[key] = text;
  }
  return out;
}

/** Zone + generic-cheek labels for card titles and note de-duplication. */
export function coachZoneDisplayLabelMap(
  translate: (key: CoachZoneDisplayLabelKey) => string,
): Partial<Record<CoachZoneDisplayLabelKey, string>> {
  const out: Partial<Record<CoachZoneDisplayLabelKey, string>> = {};
  const keys = [...Object.values(ZONE_LABEL_KEY), ...Object.values(CHEEK_UNKNOWN_LABEL_KEY)];
  for (const key of keys) {
    const text = asTrimmedString(translate(key));
    if (text) out[key] = text;
  }
  return out;
}
