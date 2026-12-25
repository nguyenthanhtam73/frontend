/**
 * Writes the folded-arm sleeves for `pouty_arms_crossed`: one file per home
 * pajama set and one per gift-box top. Same 220×250 viewBox and shoulder
 * points (82,158 / 138,158) as the outfit files. Colours match each top.
 */
import fs from "node:fs";
import path from "node:path";

const LINE = "#B37E6A";
const SKIN = "#FFE4DA";

const gift = path.resolve("public/mascot/gift/top");

/** The gift sleeve files already carry each top's sleeve and cuff colour. */
function giftColours(id) {
  const svg = fs.readFileSync(path.join(gift, `arm_chin__${id}.svg`), "utf8");
  const colours = (attr) =>
    [...svg.matchAll(new RegExp(`${attr}="(#[0-9A-Fa-f]{6})"`, "g"))]
      .map((match) => match[1])
      .filter((colour) => colour.toUpperCase() !== SKIN);
  const stops = colours("stop-color");
  const fills = colours("fill");
  const sleeve = stops[0] ?? fills[0];
  const cuff = [...fills, ...stops].find((colour) => colour !== sleeve) ?? sleeve;
  return { sleeve, cuff };
}

/** The outline starts below the shoulder so each sleeve blends into the top, and rounds off at the wrist. */
const stroke = (d, colour, width, cap = "round") =>
  `<path d="${d}" stroke="${colour}" stroke-width="${width}" stroke-linecap="${cap}" stroke-linejoin="round"/>`;

function sleevePath({ d, outlineD, wrist: [x, y], cuffD, seamD }, { sleeve, cuff }) {
  return `<circle cx="${x}" cy="${y}" r="8" fill="${LINE}"/>` + stroke(outlineD, LINE, 16, "butt") + stroke(d, sleeve, 11.6) + stroke(cuffD, cuff, 11.6, "butt") + stroke(seamD, LINE, 1.8);
}

const hand = ([x, y]) =>
  `<ellipse cx="${x}" cy="${y}" rx="6.2" ry="5.6" fill="${SKIN}" stroke="${LINE}" stroke-width="2.2"/>`;

const UNDER = {
  d: "M82.5 157 C76 166 76 175 86 177.5 C99 180.5 115 173 128 167",
  outlineD: "M78.2 166.2 C77.2 171.5 79.5 175.9 86 177.5 C99 180.5 115 173 128 167",
  wrist: [128, 167],
  cuffD: "M121 170.2 L126 167.9",
  seamD: "M118.6 165 L123.4 175.4",
  hand: [130, 166],
};
const OVER = {
  d: "M137.5 157 C144 166 144 176 134 178.5 C121 181.5 105 174 92 168",
  outlineD: "M141.8 166.4 C142.8 172.1 140.5 176.9 134 178.5 C121 181.5 105 174 92 168",
  wrist: [92, 168],
  cuffD: "M99 171.2 L94 168.9",
  seamD: "M101.4 166 L96.6 176.4",
  hand: [90, 167],
};

/** Both hands go on last so neither is half-covered by the other sleeve. */
function crossed(colours) {
  const art = sleevePath(UNDER, colours) + sleevePath(OVER, colours) + hand(UNDER.hand) + hand(OVER.hand);
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 250" fill="none">${art}</svg>\n`
  );
}

const write = (file, colours) => fs.writeFileSync(path.resolve(file), crossed(colours));

write("public/mascot/outfits/arms_crossed__pajamas.svg", { sleeve: "#FFC2D6", cuff: "#FFE3EC" });
write("public/mascot/outfits/arms_crossed__pajamas_boy.svg", { sleeve: "#CDE5FF", cuff: "#F2F8FF" });

for (const name of fs.readdirSync(gift)) {
  if (!name.startsWith("top_")) continue;
  const id = name.replace(/\.svg$/, "");
  write(`public/mascot/gift/top/arms_crossed__${id}.svg`, giftColours(id));
}
