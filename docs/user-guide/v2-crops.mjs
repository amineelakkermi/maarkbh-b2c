// Cuts the long "add vehicle" capture into the three sections the guide shows, for each language and theme (light + dark).
// Run after a capture:  node docs/user-guide/v2-crops.mjs
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const sharp = require("sharp");
const dir = path.dirname(fileURLToPath(import.meta.url));
const S = path.join(dir, "screenshots/v2");
const defs = [];
for (const en of [false, true]) {
  for (const dark of [false, true]) {
    const sfx = (en ? "-en" : "") + (dark ? "-dark" : "");
    const file = path.join(S, `b2b/b2b-02-add-vehicle-c-desktop${sfx}.webp`);
    // the capture is 2880 px wide for a 1920-unit page: every rectangle below is in page units
    const meta = await sharp(file).metadata();
    const k = meta.width / 1920;
    const H = Math.round(meta.height / k);
    const R = (l, t, w, h) => {
      const left = Math.round(l * k), top = Math.round(t * k);
      return [left, top, Math.min(Math.round(w * k), meta.width - left), Math.min(Math.round(h * k), meta.height - top)];
    };
    // sections end on card edges, so no card is ever cut in half
    const D = en
      ? { A: R(295, 0, 1625, 1600), B: R(295, 1605, 810, 825), C: R(295, 2430, 810, H - 2430) }
      : { A: R(0, 0, 1625, 1590), B: R(815, 1595, 810, 815), C: R(815, 2415, 810, H - 2415) };
    defs.push([`d1${sfx}`, file, ...D.A], [`d2${sfx}`, file, ...D.B], [`d3${sfx}`, file, ...D.C]);
  }
}
for (const [n, f, left, top, width, height] of defs) {
  await sharp(f).extract({ left, top, width, height }).webp({ quality: 85 }).toFile(path.join(S, `guide/add-vehicle-${n}.webp`));
  console.log(n, width, height);
}
