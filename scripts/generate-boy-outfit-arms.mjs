/**
 * Sleeve files for the boy companion outfits. The arm shapes are the boy
 * pajamas ones; only the sleeve and cuff colours change.
 */
import fs from "node:fs";
import path from "node:path";

const dir = path.resolve("public/mascot/outfits");
const SLEEVE = /#CDE5FF/gi;
const CUFF = /#F2F8FF/gi;

const COLOURS = {
  boy_tee: { sleeve: "#B5E8D5", cuff: "#E6F8F1" },
  boy_hoodie: { sleeve: "#A3B6D6", cuff: "#A8D5BA" },
  boy_pajamas: { sleeve: "#CFF1E6", cuff: "#9FD3EE" },
};

for (const arm of ["arm_wave_right", "arms_up", "arm_chin"]) {
  const source = fs.readFileSync(path.join(dir, `${arm}__pajamas_boy.svg`), "utf8");
  for (const [outfit, { sleeve, cuff }] of Object.entries(COLOURS)) {
    fs.writeFileSync(path.join(dir, `${arm}__${outfit}.svg`), source.replace(SLEEVE, sleeve).replace(CUFF, cuff));
  }
}
