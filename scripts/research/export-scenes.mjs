// copies the TyCHO scenes of the research page out of the pages they were built into, as two files each in
// public/research/: the scene document <id>.tys (JSON) and the data container <id>.tyd. the page adapts each scene to
// the width of its figure and to the theme when it loads it (src/lib/tycho/scenes.ts).
//
// the scenes are written by scripts outside this repository: the talk deck's scenes/diffusion_reverse_process.py and
// scenes/homotopy_steps.py, and Auto_GNC's scripts/tycho/ for the guidance recovery. they are scene format 0.4, which
// the runtime in public/vendor/tycho (the one the deck uses) reads. run after a new render:
//   node scripts/research/export-scenes.mjs            (RESEARCH=<folder> if the research folder is elsewhere)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const research = process.env.RESEARCH ?? path.join(os.homedir(), 'Documents/PhD_Princeton/Research');
const talk = 'Presentations/talk-ml-trajectory-generation/scenes/build';
const autoGnc = 'Auto_GNC_project/Auto_GNC/results/tycho';

const sources = {
  'reverse-diffusion': `${talk}/diffusion-reverse-process.html`,
  homotopy: `${talk}/homotopy-steps.html`,
  guidance: `${autoGnc}/a10_guidance_recovery_costates_heo_l1_halo_l1_final_seed0_sample0663_clean.html`,
};

// the text of a page's block <script data-tycho="scene|data" data-encoding="base64">, decoded
function block(html, name, file) {
  const match = html.match(new RegExp(`<script[^>]*data-tycho="${name}"[^>]*>([^<]*)</script>`));
  if (!match) throw new Error(`export-scenes: no ${name} block in ${file}`);
  return Buffer.from(match[1].trim(), 'base64');
}

const out = path.join(root, 'public/research');
await mkdir(out, { recursive: true });
for (const [id, source] of Object.entries(sources)) {
  const file = path.join(research, source);
  const html = await readFile(file, 'utf8');
  const scene = JSON.parse(block(html, 'scene', file).toString('utf8'));
  const data = block(html, 'data', file);
  if (scene.version !== '0.4') console.warn(`export-scenes: ${id} is scene format ${scene.version}, not 0.4`);
  await writeFile(path.join(out, `${id}.tys`), JSON.stringify(scene));
  await writeFile(path.join(out, `${id}.tyd`), data);
  console.log(`export-scenes: ${id}: scene ${(JSON.stringify(scene).length / 1024).toFixed(0)} KiB, data ${(data.length / 1024).toFixed(0)} KiB`);
}
