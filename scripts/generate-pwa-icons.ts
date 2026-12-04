/**
 * scripts/generate-pwa-icons.ts
 *
 * Generates PWA icons in public/ from public/logo.png:
 *   - public/icon-192.png          (192x192, any)
 *   - public/icon-512.png          (512x512, any)
 *   - public/icon-512-maskable.png (512x512, maskable — logo at ~70% on a solid
 *                                   #245a72 canvas so it survives Android
 *                                   adaptive-icon masking / iOS rounding)
 *
 * Run:  npx tsx scripts/generate-pwa-icons.ts
 * Auto: chained in the "prebuild" hook in package.json.
 */

import { existsSync, readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import sharp from "sharp";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(__dirname, "..", "public");

const SOURCE = join(PUBLIC, "logo.png");
const THEME_COLOR = "#245a72";

async function main() {
  if (!existsSync(SOURCE)) {
    console.error(`[pwa-icons] ${SOURCE} not found — aborting.`);
    process.exit(1);
  }

  const logo = readFileSync(SOURCE);

  // Plain icons: logo resized, kept as-is (transparent background preserved).
  await sharp(logo)
    .resize(192, 192, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(join(PUBLIC, "icon-192.png"));
  console.log("[pwa-icons] wrote public/icon-192.png");

  await sharp(logo)
    .resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(join(PUBLIC, "icon-512.png"));
  console.log("[pwa-icons] wrote public/icon-512.png");

  // Maskable: solid theme-color canvas, logo at ~70% (≈360px) centered,
  // leaving the outer 10% as safe zone for launcher masking.
  const canvas = sharp({
    create: {
      width: 512,
      height: 512,
      channels: 4,
      background: THEME_COLOR,
    },
  });

  const inner = await sharp(logo)
    .resize(360, 360, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  await canvas
    .composite([{ input: inner, gravity: "center" }])
    .png()
    .toFile(join(PUBLIC, "icon-512-maskable.png"));
  console.log("[pwa-icons] wrote public/icon-512-maskable.png");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
