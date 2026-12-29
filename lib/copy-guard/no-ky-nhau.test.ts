import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

/** Say «không hợp nhau». Escaped so this file does not match itself. */
const BANNED = /k(?:\u1ef5|\u1ecb)\s+nhau/i;

const SKIP = new Set(["node_modules", ".next", ".git", ".vercel", "test-results", "playwright-report"]);
const TEXT = /\.(?:[cm]?[jt]sx?|json|mdx?|css|html|svg|txt|webmanifest|ya?ml)$/;

function textFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (SKIP.has(entry.name)) return [];
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return textFiles(full);
    return TEXT.test(entry.name) ? [full] : [];
  });
}

describe("compatibility wording", () => {
  it("never says two ingredients «k\u1ef5» each other", () => {
    const files = textFiles(process.cwd());
    assert.ok(files.some((file) => file.endsWith(path.join("compatibility", "pairs.ts"))));
    const hits = files.filter((file) => BANNED.test(fs.readFileSync(file, "utf8").normalize("NFC")));
    assert.deepEqual(hits.map((file) => path.relative(process.cwd(), file)), []);
  });
});
