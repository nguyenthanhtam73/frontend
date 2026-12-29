/**
 * Writes the folded-arm sleeves for `pouty_arms_crossed`: one file for every
 * outfit (home, closet, boy, Xu shop) and every gift-box top. Same 220×250
 * viewBox as the outfit files. Colours
 * come from each outfit's own sleeve art, so run this after adding an outfit,
 * then bump `MASCOT_ASSET_VERSION`.
 *
 * Each top also draws a resting hand beside the torso on both sides, which the
 * folded arms do not cover. So every top gets an `armless__` copy without them,
 * and `mascotStack` swaps it in for this pose.
 */
import fs from "node:fs";
import path from "node:path";

const LINE = "#B37E6A";
const SKIN = "#FFE4DA";
const OUTLINE = 13.4;
const FILL = 9;

const gift = path.resolve("public/mascot/gift/top");
const SHORT_SLEEVES = new Set(
  JSON.parse(fs.readFileSync(path.resolve("lib/mascot/game/gift-wear.json"), "utf8")).shortSleeves,
);

function coloursIn(file, attr) {
  const svg = fs.readFileSync(file, "utf8");
  return [...svg.matchAll(new RegExp(`${attr}="(#[0-9A-Fa-f]{6})"`, "g"))]
    .map((match) => match[1])
    .filter((colour) => colour.toUpperCase() !== SKIN);
}

/** The gift sleeve files already carry each top's sleeve and cuff colour. */
function giftColours(id) {
  const file = path.join(gift, `arm_chin__${id}.svg`);
  const stops = coloursIn(file, "stop-color");
  const fills = coloursIn(file, "fill");
  const sleeve = stops[0] ?? fills[0];
  const cuff = [...fills, ...stops].find((colour) => colour !== sleeve) ?? sleeve;
  return { sleeve, cuff, short: SHORT_SLEEVES.has(id) };
}

/** Mirrors left-arm coordinates across the figure's centre line, x = 110. */
const side = (flip) => (x) => (flip ? Math.round((220 - x) * 10) / 10 : x);

const stroke = (d, colour, width, cap = "round") =>
  `<path d="${d}" stroke="${colour}" stroke-width="${width}" stroke-linecap="${cap}" stroke-linejoin="round"/>`;

/**
 * One arm: shoulder, elbow, then a short forearm across the chest. The outline
 * starts below the shoulder so the sleeve blends into the top. Short-sleeved
 * tops stop their sleeve at the elbow.
 */
function arm({ sleeve, short }, flip) {
  const x = side(flip);
  const shoulder = `M${x(88)} 158 C${x(86)} 163.5 ${x(85.6)} 172.6 ${x(93)} 174.2`;
  const fore = `C${x(102)} 176 ${x(112)} 172 ${x(123)} 167.6`;
  const outline = stroke(`M${x(86.4)} 164.5 C${x(86.2)} 169.6 ${x(88)} 173.1 ${x(93)} 174.2 ${fore}`, LINE, OUTLINE);
  if (!short) return outline + stroke(`${shoulder} ${fore}`, sleeve, FILL);
  return (
    outline +
    stroke(shoulder, sleeve, FILL) +
    stroke(`M${x(93)} 174.2 ${fore}`, SKIN, FILL, "butt") +
    stroke(`M${x(93.6)} 169.6 L${x(92.4)} 178.8`, LINE, 1.8)
  );
}

/** The cuff sits by the hand, so both wrists show even where the other arm covers one. */
function cuffBand({ cuff, short }, flip) {
  if (short) return "";
  const x = side(flip);
  return (
    stroke(`M${x(116.6)} 170.2 L${x(121.5)} 168.2`, cuff, FILL, "butt") +
    stroke(`M${x(114.8)} 167.1 L${x(117.9)} 174.5`, LINE, 1.6)
  );
}

/** A mitten resting on the other arm: rounded palm with two finger creases. */
function hand(flip) {
  const x = side(flip);
  return (
    `<path d="M${x(121.4)} 163.6 C${x(124.6)} 160.2 ${x(131.6)} 159.8 ${x(133.8)} 163.6 C${x(135.8)} 167.2 ${x(133)} 171.4 ${x(128.4)} 171.8 C${x(125.4)} 172 ${x(123)} 171.4 ${x(121.8)} 170 Z" fill="${SKIN}" stroke="${LINE}" stroke-width="2.2" stroke-linejoin="round"/>` +
    stroke(`M${x(134)} 165.4 L${x(130.2)} 165.8`, LINE, 1.4) +
    stroke(`M${x(132.8)} 168.8 L${x(129.6)} 168.6`, LINE, 1.4)
  );
}

/** Cuffs and hands go on last so neither side is half-covered by the other sleeve. */
function crossed(colours) {
  const art =
    arm(colours, false) +
    arm(colours, true) +
    cuffBand(colours, false) +
    cuffBand(colours, true) +
    hand(false) +
    hand(true);
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 250" fill="none">${art}</svg>\n`
  );
}

let written = 0;
function write(file, colours) {
  fs.writeFileSync(file, crossed(colours));
  written += 1;
}

for (const dir of ["public/mascot/outfits", "public/mascot/shop/layers/outfits"]) {
  const root = path.resolve(dir);
  for (const name of fs.readdirSync(root).sort()) {
    const id = name.match(/^arm_wave_right__(.+)\.svg$/)?.[1];
    if (!id) continue;
    const [sleeve, cuff = sleeve] = coloursIn(path.join(root, name), "fill");
    write(path.join(root, `arms_crossed__${id}.svg`), { sleeve, cuff });
  }
}

for (const name of fs.readdirSync(gift).sort()) {
  if (!name.startsWith("top_")) continue;
  const id = name.replace(/\.svg$/, "");
  write(path.join(gift, `arms_crossed__${id}.svg`), giftColours(id));
}

const RESTING_HAND = /<circle cx="(?:82|138)(?:\.00)?" cy="158(?:\.00)?"[^>]*\/>/g;
const TOPS = [
  ["public/mascot/outfit", /^outfit_/],
  ["public/mascot/outfits", /^(outfit_|base_top__)/],
  ["public/mascot/shop/layers/outfits", /^outfit_/],
  ["public/mascot/gift/top", /^top_/],
];
let armless = 0;
for (const [dir, prefix] of TOPS) {
  const root = path.resolve(dir);
  for (const name of fs.readdirSync(root).sort()) {
    if (!prefix.test(name)) continue;
    const svg = fs.readFileSync(path.join(root, name), "utf8");
    fs.writeFileSync(path.join(root, `armless__${name}`), svg.replace(RESTING_HAND, ""));
    armless += 1;
  }
}

console.log(`wrote ${written} crossed-arm files and ${armless} armless tops`);
