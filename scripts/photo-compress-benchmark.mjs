/**
 * Real Chromium measurement: compressPhotoFile on main vs PR branch.
 * Generates local test JPEGs, bundles compress from each ref, writes artifacts.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const ARTIFACT_DIR = "/opt/cursor/artifacts/photo-compress-benchmark";
const INPUT_DIR = path.join(ARTIFACT_DIR, "inputs");
const BUNDLE_DIR = path.join(ARTIFACT_DIR, "bundles");

const CASES = [
  { id: "4000x3000-o1-5mb", label: "4000×3000, EXIF 1, ~5 MB" },
  { id: "4000x3000-o6", label: "4000×3000, EXIF 6" },
  { id: "3000x4000-no-exif", label: "3000×4000, no EXIF" },
  { id: "1200x900-o1-300kb", label: "1200×900, EXIF 1, ~300 KB" },
];

function exifApp1Segment(orientation) {
  const tiff = new Uint8Array([
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x49, 0x49, 0x2a, 0x00, 0x08, 0x00,
    0x00, 0x00, 0x01, 0x00, 0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00,
    orientation & 0xff, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  ]);
  const segmentLength = tiff.length + 2;
  const out = new Uint8Array(4 + tiff.length);
  out[0] = 0xff;
  out[1] = 0xe1;
  out[2] = (segmentLength >> 8) & 0xff;
  out[3] = segmentLength & 0xff;
  out.set(tiff, 4);
  return out;
}

function injectExifOrientation(jpeg, orientation) {
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Error("not jpeg");
  const segment = exifApp1Segment(orientation);
  const merged = new Uint8Array(2 + segment.length + (jpeg.length - 2));
  merged[0] = 0xff;
  merged[1] = 0xd8;
  merged.set(segment, 2);
  merged.set(jpeg.subarray(2), 2 + segment.length);
  return merged;
}

function readJpegUint16(data, offset) {
  return (data[offset] << 8) | data[offset + 1];
}

function jpegStoredDimensions(data) {
  if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 4 <= data.length) {
    if (data[offset] !== 0xff) return null;
    const marker = data[offset + 1];
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const segmentLength = readJpegUint16(data, offset + 2);
    if (marker === 0xc0 || marker === 0xc2) {
      return {
        width: readJpegUint16(data, offset + 7),
        height: readJpegUint16(data, offset + 5),
      };
    }
    offset += 2 + segmentLength;
  }
  return null;
}

function ffmpegJpeg(width, height, qv) {
  const out = path.join(INPUT_DIR, `_tmp_${width}x${height}_q${qv}.jpg`);
  execSync(
    `ffmpeg -y -loglevel error -f lavfi -i "testsrc2=size=${width}x${height}:rate=1" -frames:v 1 -q:v ${qv} "${out}"`,
    { stdio: "inherit" },
  );
  return fs.readFileSync(out);
}

/** Pad with a COM segment so file size matches camera originals without changing decoded pixels. */
function padJpegToSize(jpeg, targetBytes) {
  if (jpeg.length >= targetBytes) return jpeg;
  if (jpeg[jpeg.length - 2] !== 0xff || jpeg[jpeg.length - 1] !== 0xd9) {
    throw new Error("jpeg missing EOI");
  }
  const payloadLen = targetBytes - jpeg.length - 4;
  if (payloadLen < 2) return jpeg;
  const com = new Uint8Array(4 + payloadLen);
  com[0] = 0xff;
  com[1] = 0xfe;
  const segmentLength = payloadLen + 2;
  com[2] = (segmentLength >> 8) & 0xff;
  com[3] = segmentLength & 0xff;
  const out = new Uint8Array(jpeg.length - 2 + com.length + 2);
  out.set(jpeg.subarray(0, jpeg.length - 2), 0);
  out.set(com, jpeg.length - 2);
  out[out.length - 2] = 0xff;
  out[out.length - 1] = 0xd9;
  return out;
}

function jpegAtTargetSize(width, height, targetBytes, orientation = 1) {
  let bytes = ffmpegJpeg(width, height, 3);
  if (orientation !== 1) bytes = Buffer.from(injectExifOrientation(bytes, orientation));
  bytes = Buffer.from(padJpegToSize(bytes, targetBytes));
  return bytes;
}

function generateInputs() {
  fs.mkdirSync(INPUT_DIR, { recursive: true });
  const files = {
    "4000x3000-o1-5mb": jpegAtTargetSize(4000, 3000, 5 * 1024 * 1024, 1),
    "4000x3000-o6": jpegAtTargetSize(4000, 3000, 5 * 1024 * 1024, 6),
    "3000x4000-no-exif": ffmpegJpeg(3000, 4000, 3),
    "1200x900-o1-300kb": jpegAtTargetSize(1200, 900, 300 * 1024, 1),
  };
  for (const [id, data] of Object.entries(files)) {
    fs.writeFileSync(path.join(INPUT_DIR, `${id}.jpg`), data);
  }
}

function bundleCompress(repoRoot, outFile, globalName) {
  const entrySrc = path.join(REPO_ROOT, "scripts/photo-compress-benchmark-entry.ts");
  const entry = path.join(repoRoot, "scripts/photo-compress-benchmark-entry.ts");
  fs.mkdirSync(path.dirname(entry), { recursive: true });
  fs.copyFileSync(entrySrc, entry);
  execSync(
    `npx --yes esbuild "${entry}" --bundle --format=iife --global-name=${globalName} --platform=browser --target=es2022 --outfile="${outFile}" --tsconfig="${path.join(repoRoot, "tsconfig.json")}"`,
    { cwd: repoRoot, stdio: "inherit" },
  );
}

function ensureMainWorktree() {
  const wt = path.join(REPO_ROOT, "..", "frontend-main-benchmark");
  if (!fs.existsSync(path.join(wt, ".git"))) {
    execSync(`git worktree add "${wt}" origin/main`, { cwd: REPO_ROOT, stdio: "inherit" });
  }
  return wt;
}

function writeHarnessHtml() {
  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>photo compress benchmark</title></head>
<body>
<script src="./bundles/compress-main.js"></script>
<script src="./bundles/compress-branch.js"></script>
<script>
  window.runBenchmark = async (bytes, name) => {
    const u8 = new Uint8Array(bytes);
    const out = { main: {}, branch: {} };
    for (const mode of ['checkin', 'onboarding']) {
      const fnMain = mode === 'checkin' ? PhotoCompressMain.measureCheckIn : PhotoCompressMain.measureOnboarding;
      const fnBranch = mode === 'checkin' ? PhotoCompressBranch.measureCheckIn : PhotoCompressBranch.measureOnboarding;
      out.main[mode] = await fnMain(u8, name);
      out.branch[mode] = await fnBranch(u8, name);
    }
    return out;
  };
</script>
</body></html>`;
  fs.writeFileSync(path.join(ARTIFACT_DIR, "harness.html"), html);
}

async function runBrowserBenchmark() {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(`file://${path.join(ARTIFACT_DIR, "harness.html")}`);

  const results = [];
  for (const { id, label } of CASES) {
    const filePath = path.join(INPUT_DIR, `${id}.jpg`);
    const bytes = fs.readFileSync(filePath);
    const dims = jpegStoredDimensions(bytes);
    const measured = await page.evaluate(
      async ({ data, name }) => window.runBenchmark(data, name),
      { data: [...bytes], name: `${id}.jpg` },
    );
    results.push({
      id,
      label,
      inputBytes: bytes.length,
      storedWidth: dims?.width ?? null,
      storedHeight: dims?.height ?? null,
      main: measured.main,
      branch: measured.branch,
    });
  }
  await browser.close();
  return results;
}

function markdownTable(results) {
  const lines = [
    "# Photo compress benchmark (Chromium, main vs branch)",
    "",
    "| Input | Stored | Input bytes | Mode | main dims | main bytes | branch dims | branch bytes |",
    "| --- | --- | ---: | --- | --- | ---: | --- | ---: |",
  ];
  for (const row of results) {
    const stored =
      row.storedWidth && row.storedHeight ? `${row.storedWidth}×${row.storedHeight}` : "?";
    for (const mode of ["checkin", "onboarding"]) {
      const m = row.main[mode];
      const b = row.branch[mode];
      lines.push(
        `| ${row.label} | ${stored} | ${row.inputBytes} | ${mode} | ${m.width}×${m.height} | ${m.bytes} | ${b.width}×${b.height} | ${b.bytes} |`,
      );
    }
  }
  return lines.join("\n");
}

function main() {
  fs.mkdirSync(BUNDLE_DIR, { recursive: true });
  const mainRoot = ensureMainWorktree();
  generateInputs();
  bundleCompress(mainRoot, path.join(BUNDLE_DIR, "compress-main.js"), "PhotoCompressMain");
  bundleCompress(REPO_ROOT, path.join(BUNDLE_DIR, "compress-branch.js"), "PhotoCompressBranch");
  writeHarnessHtml();
}

main();

const results = await runBrowserBenchmark();
const table = markdownTable(results);
fs.writeFileSync(path.join(ARTIFACT_DIR, "results.json"), JSON.stringify(results, null, 2));
fs.writeFileSync(path.join(ARTIFACT_DIR, "results.md"), table);
fs.copyFileSync(
  path.join(REPO_ROOT, "scripts/photo-compress-benchmark.mjs"),
  path.join(ARTIFACT_DIR, "photo-compress-benchmark.mjs"),
);
fs.copyFileSync(
  path.join(REPO_ROOT, "scripts/photo-compress-benchmark-entry.ts"),
  path.join(ARTIFACT_DIR, "photo-compress-benchmark-entry.ts"),
);
console.log(table);