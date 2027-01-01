/**
 * Folded-arm sleeves for `pouty_arms_crossed`. Same 220×250 viewBox; shoulder
 * points ~82,157 / 137.5,157. Colours come from each outfit's arm_chin file.
 */
import fs from "node:fs";
import path from "node:path";

const LINE = "#B37E6A";
const SKIN = "#FFE4DA";

const outfitsDir = path.resolve("public/mascot/outfits");
const giftDir = path.resolve("public/mascot/gift/top");

/** Sleeve and cuff from an existing bent-arm drawing (not skin tones). */
function coloursFromChin(svgPath) {
  const svg = fs.readFileSync(svgPath, "utf8");
  const colours = (attr) =>
    [...svg.matchAll(new RegExp(`${attr}="(#[0-9A-Fa-f]{6})"`, "g"))]
      .map((match) => match[1])
      .filter((colour) => colour.toUpperCase() !== SKIN);
  const stops = colours("stop-color");
  const fills = colours("fill");
  const sleeve = stops[0] ?? fills[0] ?? "#FFC2D6";
  const cuff = [...fills, ...stops].find((colour) => colour !== sleeve) ?? sleeve;
  return { sleeve, cuff };
}

const stroke = (d, colour, width, cap = "round") =>
  `<path d="${d}" stroke="${colour}" stroke-width="${width}" stroke-linecap="${cap}" stroke-linejoin="round"/>`;

function sleevePath({ d, outlineD, wrist: [x, y], cuffD, seamD }, { sleeve, cuff }) {
  return (
    `<circle cx="${x}" cy="${y}" r="7" fill="${LINE}"/>` +
    stroke(outlineD, LINE, 14, "butt") +
    stroke(d, sleeve, 10.8) +
    stroke(cuffD, cuff, 10.8, "butt") +
    stroke(seamD, LINE, 1.6)
  );
}

const hand = ([x, y]) =>
  `<ellipse cx="${x}" cy="${y}" rx="5.6" ry="5.2" fill="${SKIN}" stroke="${LINE}" stroke-width="2"/>`;

/** Shorter fold: wrists stay inside the torso, hands meet near the sternum. */
const UNDER = {
  d: "M82.5 157 C79.5 162 80 168 89 170.5 C96.5 172 103 170.5 107.5 168.5",
  outlineD: "M78.5 163.5 C78 167.5 81 170.5 89 170.5 C96.5 172 103 170.5 107.5 168.5",
  wrist: [107.5, 168.5],
  cuffD: "M103.8 169.8 L107.2 168.6",
  seamD: "M102 164.5 L105.5 172",
  hand: [106, 167.5],
};
const OVER = {
  d: "M137.5 157 C140.5 162 140 168 131 170.5 C123.5 172 117 170.5 112.5 168.5",
  outlineD: "M141.5 163.5 C142 167.5 139 170.5 131 170.5 C123.5 172 117 170.5 112.5 168.5",
  wrist: [112.5, 168.5],
  cuffD: "M116.2 169.8 L112.8 168.6",
  seamD: "M118 164.5 L114.5 172",
  hand: [114, 167.5],
};

function crossed(colours) {
  const art = sleevePath(UNDER, colours) + sleevePath(OVER, colours) + hand(UNDER.hand) + hand(OVER.hand);
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 250" fill="none">${art}</svg>\n`
  );
}

const write = (file, colours) => fs.writeFileSync(path.resolve(file), crossed(colours));

for (const name of fs.readdirSync(outfitsDir)) {
  if (!name.startsWith("arm_chin__") || !name.endsWith(".svg")) continue;
  const key = name.slice("arm_chin__".length, -".svg".length);
  write(`public/mascot/outfits/arms_crossed__${key}.svg`, coloursFromChin(path.join(outfitsDir, name)));
}

for (const name of fs.readdirSync(giftDir)) {
  if (!name.startsWith("top_") || !name.endsWith(".svg")) continue;
  const id = name.replace(/\.svg$/, "");
  const chin = path.join(giftDir, `arm_chin__${id}.svg`);
  if (!fs.existsSync(chin)) continue;
  write(`public/mascot/gift/top/arms_crossed__${id}.svg`, coloursFromChin(chin));
}