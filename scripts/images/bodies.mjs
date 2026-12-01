// writes the pictures of the Earth and the Moon into public/images/, each at exactly the pixels it is drawn at, so
// that it is drawn pixel for pixel:
// - for the background (src/lib/backdrop.ts): each body of BODIES at every density of DENSITIES, i.e. at 1, 2, and 3
//   times its size
// - for the figures of the research page and the stills of the home page (src/lib/tycho/): each body a scene's spec
//   or a still gives a size, at the ratios of RATIOS (the viewer draws at up to 2 pixels per CSS px)
// they are scaled down from NASA's pictures (see LICENSE) with a Lanczos filter and a light sharpening, and stored as
// lossless WebP. the sources are cutouts on a transparent background: those of this repository in sources/ (europa.png
// and titan.png, which cutout.mjs makes), else those in Auto_GNC's assets/bodies/ (earth.png, 1078 px, and moon.png,
// 886 px; see the README there). run after one of these sizes changes:
//   node scripts/images/bodies.mjs            (RESEARCH=<folder> if the research folder is elsewhere)
import { existsSync } from 'node:fs';
import { readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { BODIES, DENSITIES, picture } from '../../src/lib/backdrop.ts';
import { RATIOS } from '../../src/lib/tycho/bodies.ts';
import { specs } from '../../src/lib/tycho/scenes.ts';
import { stills } from '../../src/lib/tycho/stills.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const research = process.env.RESEARCH ?? path.join(os.homedir(), 'Documents/PhD_Princeton/Research');
const sources = path.join(research, 'Auto_GNC_project/Auto_GNC/assets/bodies');
const own = path.join(root, 'scripts/images/sources');
const sourceOf = (name) => [own, sources].map((folder) => path.join(folder, `${name}.png`)).find((file) => existsSync(file));
const out = path.join(root, 'public/images');

// the sizes in pixels each body is wanted at
const wanted = new Map(BODIES.map(({ name }) => [name, new Set()]));
for (const { name, size } of BODIES) for (const density of DENSITIES) wanted.get(name).add(size * density);
for (const { bodies } of [...Object.values(specs), ...Object.values(stills)]) {
  for (const [name, size] of Object.entries(bodies ?? {})) {
    if (!wanted.has(name)) wanted.set(name, new Set());
    if (!Number.isInteger(size)) throw new Error(`bodies: the size ${size} of ${name} is not a whole number of px`);
    for (const ratio of RATIOS) wanted.get(name).add(size * ratio);
  }
}

// pictures of the bodies from an earlier set of sizes
const written = new Set([...wanted].flatMap(([name, sizes]) => [...sizes].map((px) => path.basename(picture(name, px)))));
for (const file of await readdir(out)) {
  if ([...wanted.keys()].some((name) => new RegExp(`^${name}(-\\d+)?\\.webp$`).test(file)) && !written.has(file)) {
    await rm(path.join(out, file));
    console.log(`removed ${file}`);
  }
}

for (const [name, sizes] of wanted) {
  const source = sourceOf(name);
  if (!source) throw new Error(`bodies: no picture of ${name} in ${own} or ${sources}`);
  for (const px of [...sizes].sort((a, b) => a - b)) {
    const file = path.join(root, 'public', picture(name, px));
    await sharp(source)
      .resize(px, px, { kernel: 'lanczos3' })
      .sharpen({ sigma: 0.5 })
      .webp({ lossless: true, effort: 6 })
      .toFile(file);
    console.log(`wrote ${path.relative(root, file)}`);
  }
}
