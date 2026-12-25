import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { BACKEND_NUDGE_TEMPLATES } from "@/lib/mascot/game/nudge-voice";
import { LOI_LINES } from "@/lib/mascot/loi-noi";
import vi from "../../messages/vi.json";

const BANNED = [
  { label: "«mày» / «tao»", pattern: /(?<![\p{L}\p{M}])(mày|tao)(?![\p{L}\p{M}])/iu },
  { label: "«routine»", pattern: /routine/i },
  { label: "«điểm tổng»", pattern: /điểm tổng/i },
];

type Line = [string, string];

function strings(node: unknown, path: string): Line[] {
  if (typeof node === "string") return [[path, node]];
  if (!node || typeof node !== "object") return [];
  return Object.entries(node).flatMap(([key, value]) => strings(value, `${path}.${key}`));
}

function offenders(lines: Line[]): string[] {
  return lines.flatMap(([where, text]) =>
    BANNED.filter((rule) => rule.pattern.test(text)).map((rule) => `${where} has ${rule.label}: ${text}`),
  );
}

/** `checkIn` strings a game sheet renders by key, so its own copy cannot hide them. */
function borrowedCheckInLines(file: string): Line[] {
  const source = readFileSync(new URL(`../../components/mascot/game/${file}`, import.meta.url), "utf8");
  const keys = [...source.matchAll(/(?:checkIn|checkInCopy)\(\s*["'`]([\w.]+)/g)].map((match) => match[1]!);
  return keys.flatMap((key) => {
    // A template key such as `conditions.${id}` covers its whole group.
    if (key.endsWith(".")) {
      const group = key.slice(0, -1);
      if (group === "coach") {
        return ["gaugeFeelLow", "gaugeFeelMid", "gaugeFeelOk"].flatMap((leaf) => lookup(`coach.${leaf}`));
      }
      return lookup(group);
    }
    return lookup(key);
  });
}

function lookup(key: string): Line[] {
  const node = key.split(".").reduce<unknown>((cur, part) => (cur as Record<string, unknown> | undefined)?.[part], vi.checkIn);
  assert.ok(node !== undefined, `checkIn.${key} is missing from vi.json`);
  return strings(node, `checkIn.${key}`);
}

function sources(dir: URL): URL[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return sources(new URL(`${entry.name}/`, dir));
    if (/\.test\.tsx?$/.test(entry.name) || !/\.(tsx?|json|css)$/.test(entry.name)) return [];
    return [new URL(entry.name, dir)];
  });
}

describe("Bé Da Vietnamese voice", () => {
  it("keeps every mascot and room metadata string on «bạn», without jargon", () => {
    const lines = [...strings(vi.mascot, "mascot"), ...strings(vi.metadata.beDa, "metadata.beDa")];
    assert.ok(lines.length > 400);
    assert.deepEqual(offenders(lines), []);
  });

  it("keeps every speech bubble and nudge line on the same voice", () => {
    const lines: Line[] = [
      ...LOI_LINES.map((line): Line => [line.id, line.text]),
      ...BACKEND_NUDGE_TEMPLATES.map((text, index): Line => [`nudge ${index + 1}`, text]),
    ];
    assert.deepEqual(offenders(lines), []);
  });

  it("keeps the check-in strings borrowed by game sheets on the same voice", () => {
    const skin = borrowedCheckInLines("be-da-skin-sheet.tsx");
    const journal = borrowedCheckInLines("be-da-journal-sheet.tsx");
    assert.ok(skin.length > 10 && journal.length > 5);
    assert.deepEqual(offenders([...skin, ...journal]), []);
  });

  it("has no hard-coded «mày» left in Bé Da source", () => {
    const files = [
      ...sources(new URL("../../components/mascot/", import.meta.url)),
      ...sources(new URL("./", import.meta.url)),
    ];
    assert.ok(files.length > 100);
    const hits = files.filter((file) => /(?<![\p{L}\p{M}])mày(?![\p{L}\p{M}])/iu.test(readFileSync(file, "utf8")));
    // The rule written at the top of the speech file names the banned words.
    assert.deepEqual(
      hits.map((file) => file.pathname.split("/").pop()),
      ["loi_noi.json"],
    );
  });
});
