import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../test/fixtures/a3-photo-quality");

const required = [
  "good-light.jpg",
  "deep-skin-ok.jpg",
  "dark.jpg",
  "backlit.jpg",
  "blur.jpg",
];

for (const file of required) {
  const p = path.join(ROOT, file);
  if (!fs.existsSync(p) || fs.statSync(p).size < 500) {
    throw new Error(`missing or tiny fixture: ${file}`);
  }
  console.log(file, fs.statSync(p).size);
}
console.log("fixtures present");