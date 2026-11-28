// Re-encodes the existing screenshots in place with the capture settings (max width, WebP quality) and updates
// manifest.json — a quick way to apply new size settings without re-running the 8-minute capture.
// Run: node docs/user-guide/optimize.mjs
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const cfg = fs.readFileSync(path.join(dir, "capture/capture.config.ts"), "utf8");
const num = (re) => Number(cfg.match(re)[1]);
const MAX = { desktop: num(/desktop:.*?maxWidth: (\d+)/), mobile: num(/mobile:.*?maxWidth: (\d+)/) };
const WEBP = { quality: num(/WEBP = \{ quality: (\d+)/), effort: num(/effort: (\d+)/), smartSubsample: true };
const manifestPath = path.join(dir, "manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
let before = 0, after = 0;
for (const e of manifest) {
  const f = path.join(dir, "screenshots", e.file);
  const buf = fs.readFileSync(f);
  before += buf.length;
  const { data, info } = await sharp(buf).resize({ width: MAX[e.viewport], withoutEnlargement: true }).webp(WEBP).toBuffer({ resolveWithObject: true });
  if (data.length < buf.length || info.width !== e.width) { fs.writeFileSync(f, data); e.width = info.width; e.height = info.height; after += data.length; } else after += buf.length;
}
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(`${manifest.length} files: ${(before / 1048576).toFixed(1)} MB -> ${(after / 1048576).toFixed(1)} MB`);
