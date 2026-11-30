// writes the pictures of the Earth and the Moon that the background draws (src/lib/backdrop.ts) into public/images/:
// each body at every density of DENSITIES, i.e. at 1, 2, and 3 times the size it is drawn at, so that the background
// draws the one for the screen pixel for pixel. they are scaled down from NASA's pictures (see LICENSE) with a
// Lanczos filter and a light sharpening, and stored as lossless WebP. the sources are the cutouts in Auto_GNC's
// assets/bodies/ (earth.png, 1078 px, and moon.png, 886 px; see the README there). run after a size in BODIES changes:
//   node scripts/images/bodies.mjs            (RESEARCH=<folder> if the research folder is elsewhere)
import { readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { BODIES, DENSITIES, picture } from '../../src/lib/backdrop.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const research = process.env.RESEARCH ?? path.join(os.homedir(), 'Documents/PhD_Princeton/Research');
const sources = path.join(research, 'Auto_GNC_project/Auto_GNC/assets/bodies');
const out = path.join(root, 'public/images');

// pictures of the bodies from an earlier set of sizes
const written = new Set(BODIES.flatMap(({ name, size }) => DENSITIES.map((d) => path.basename(picture(name, size * d)))));
for (const file of await readdir(out)) {
  if (BODIES.some(({ name }) => new RegExp(`^${name}(-\\d+)?\\.webp$`).test(file)) && !written.has(file)) {
    await rm(path.join(out, file));
    console.log(`removed ${file}`);
  }
}

for (const { name, size } of BODIES) {
  for (const density of DENSITIES) {
    const px = size * density;
    const file = path.join(root, 'public', picture(name, px));
    await sharp(path.join(sources, `${name}.png`))
      .resize(px, px, { kernel: 'lanczos3' })
      .sharpen({ sigma: 0.5 })
      .webp({ lossless: true, effort: 6 })
      .toFile(file);
    console.log(`wrote ${path.relative(root, file)}`);
  }
}
