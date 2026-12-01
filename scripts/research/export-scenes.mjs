// copies the TyCHO scenes of the research page out of the pages they were built into, as two files each in
// public/research/: the scene document <id>.tys (JSON) and the data container <id>.tyd. the page adapts each scene to
// the width of its figure and to the theme when it loads it (src/lib/tycho/scenes.ts).
//
// the scenes are written by scripts outside this repository: the talk deck's scenes/diffusion_reverse_process.py and
// scenes/homotopy_steps.py, and Auto_GNC's scripts/tycho/ for the guidance. they are scene format 0.4, which the
// runtime in public/vendor/tycho (the one the deck uses) reads.
//
// the guidance figure also shows what its scene does not hold, the switching function of the flight and of each plan
// (src/components/GuidanceStrip.astro). these numbers are read from the cache the scene was made from and written to
// src/data/guidance.json, with the scene's clock and the times of its queries. run after a new render:
//   node scripts/research/export-scenes.mjs            (RESEARCH=<folder> if the research folder is elsewhere)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { npz } from './npz.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const research = process.env.RESEARCH ?? path.join(os.homedir(), 'Documents/PhD_Princeton/Research');
const deck = 'Presentations/talk-ml-trajectory-generation';
const talk = `${deck}/scenes/build`;
const autoGnc = 'Auto_GNC_project/Auto_GNC';

// a page with one scene, or, with `viewer`, the <tycho-viewer data-name="..."> of a page with several
const sources = {
  'reverse-diffusion': { file: `${talk}/diffusion-reverse-process.html` },
  homotopy: { file: `${talk}/homotopy-steps.html` },
  // the deck's slide "Comparison to Baselines: at an early stage, L2" with PD tracking ticked: one Hard outage of the
  // L2 transfer (test case 5, Fig. 9d of the JGCD paper) flown by five guidance methods, the scene of Auto_GNC's
  // scripts/tycho/a13_method_comparison.py, as the deck's scenes/embed_scenes.py put it in
  guidance: { file: `${deck}/index.html`, viewer: 'method-comparison-l2-0005' },
};
// the cache of that scene
const guidanceCache = `${autoGnc}/data/animations/method_comparison_heo_l2_halo_0005/method_comparison`;

// the part of a page that is the viewer of the given name
function viewerOf(html, name, file) {
  const start = html.search(new RegExp(`<tycho-viewer[^>]*data-name="${name}"`));
  const end = html.indexOf('</tycho-viewer>', start);
  if (start < 0 || end < 0) throw new Error(`export-scenes: no viewer ${name} in ${file}`);
  return html.slice(start, end);
}

// the text of a page's block <script data-tycho="scene|data" data-encoding="base64">, decoded
function block(html, name, file) {
  const match = html.match(new RegExp(`<script[^>]*data-tycho="${name}"[^>]*>([^<]*)</script>`));
  if (!match) throw new Error(`export-scenes: no ${name} block in ${file}`);
  return Buffer.from(match[1].trim(), 'base64');
}

const out = path.join(root, 'public/research');
await mkdir(out, { recursive: true });
const scenes = {};
for (const [id, source] of Object.entries(sources)) {
  const file = path.join(research, source.file);
  const page = await readFile(file, 'utf8');
  const html = source.viewer ? viewerOf(page, source.viewer, file) : page;
  const scene = JSON.parse(block(html, 'scene', file).toString('utf8'));
  const data = block(html, 'data', file);
  if (scene.version !== '0.4') console.warn(`export-scenes: ${id} is scene format ${scene.version}, not 0.4`);
  scenes[id] = scene;
  await writeFile(path.join(out, `${id}.tys`), JSON.stringify(scene));
  await writeFile(path.join(out, `${id}.tyd`), data);
  console.log(`export-scenes: ${id}: scene ${(JSON.stringify(scene).length / 1024).toFixed(0)} KiB, data ${(data.length / 1024).toFixed(0)} KiB`);
}

// the numbers of the guidance figure's strip: the flight of the network with refinement. times are in days since the
// departure; `at` is a time on the scene's clock, in seconds
{
  const scene = scenes.guidance;
  const cache = await npz(path.join(research, `${guidanceCache}.npz`));
  const [meta] = JSON.parse(await readFile(path.join(research, `${guidanceCache}.json`), 'utf8')).samples;
  // the scene counts its flight in time units and shows it in days
  const days = scene.overlays.flatMap((o) => (Array.isArray(o.text) ? o.text : [])).find((part) => part?.clock === 'value')?.factor;
  if (!days) throw new Error('export-scenes: the guidance scene does not say how many days its time unit is');
  const round = (value, digits) => Number(value.toFixed(digits));
  // every `step`-th sample and the last one, as [day, switching function]. the integrator closes in on every switch
  // of the engine with many samples at one time; of those, the first stays
  const curve = (time, switching, step) => {
    const samples = [];
    Array.from(time, (t, i) => [round(t * days, 3), round(switching[i], 5)]).forEach((sample) => {
      if (samples.length === 0 || sample[0] > samples.at(-1)[0]) samples.push(sample);
    });
    return samples.filter((_, i) => i % step === 0 || i === samples.length - 1);
  };
  // the first second at which the scene's clock, which is linear between its keys, shows a time of the flight
  const keys = scene.clock.keys;
  const secondsAt = (time) => {
    for (let i = 0; i < keys.length; i++) {
      const [at, elapsed] = keys[i];
      if (elapsed >= time - 1e-9) {
        if (i === 0 || elapsed - time < 1e-9) return at;
        const [at0, elapsed0] = keys[i - 1];
        return at0 + ((time - elapsed0) / (elapsed - elapsed0)) * (at - at0);
      }
    }
    return keys.at(-1)[0];
  };

  const handover = scene.stages.find((stage) => stage.id === 'handover');
  if (!handover || Math.abs(secondsAt(meta.handover_time) - handover.at) > 1e-6) {
    throw new Error('export-scenes: the handover of the guidance scene is not where its cache has it');
  }
  const flownTime = cache.s0_flown_time.data;
  // each method in the cache: its arrival error, its fuel from the handover on, and the times of its flight
  const KEYS = {
    refined: { error: 'newton2', fuel: 'network_refined', time: 's0_flown_time' },
    network: { error: 'network', fuel: 'network', time: 's0_alone_time' },
    pd: { error: 'pd', fuel: 'pd', time: 's0_pd_time' },
    lqr: { error: 'lqr', fuel: 'lqr', time: 's0_lqr_time' },
    resolve: { error: 'resolve', fuel: 'resolve', time: 's0_resolve_time' },
  };
  // the fuel of the nominal plan, of which the fuel a method adds is a share, as in the paper's comparison tables
  // and on the slide: the method's fuel from the handover on, less what the nominal plan had left to burn then
  const nominalFuel = cache.heo_l2_nominal_fuel.data;
  const nominalTotal = nominalFuel[0] - nominalFuel.at(-1);
  const method = ({ variable, label }) => {
    const keys = KEYS[variable];
    if (!keys) throw new Error(`export-scenes: the guidance scene has a method ${variable} that the export does not know`);
    const error = meta.arrival_errors[keys.error];
    const end = cache[keys.time].data.at(-1);
    const entry = { id: variable, label, on: scene.variables[variable].default === true, error: round(error, 4), arrives: error <= meta.tolerance };
    if (!entry.arrives) return entry;
    // the mass of the spacecraft along the flight, which only falls: what it has burned at each time, as a share of
    // what it burns in all
    const time = cache[keys.time].data;
    const mass = cache[keys.time.replace(/_time$/, '_fuel')]?.data;
    if (!mass || mass.length !== time.length) throw new Error(`export-scenes: the cache has no fuel along the flight of ${variable}`);
    const burned = mass[0] - mass.at(-1);
    const burn = [];
    Array.from(time, (t, i) => [round(t * days, 3), round((mass[0] - mass[i]) / burned, 4)]).forEach((sample) => {
      if (burn.length === 0 || sample[0] > burn.at(-1)[0]) burn.push(sample);
    });
    return {
      ...entry,
      // percent of the nominal plan's fuel
      fuel: round((100 * (meta.fuel[keys.fuel] - meta.nominal_fuel_remaining)) / nominalTotal, 1),
      arrival: { at: round(secondsAt(end), 3), day: round(end * days, 3) },
      burn: burn.filter((_, i) => i % 3 === 0 || i === burn.length - 1),
    };
  };
  const guidance = {
    // the scene's clock: [seconds, days], linear between two keys and constant outside them
    duration: scene.clock.seconds,
    clock: keys.map(([at, elapsed]) => [round(at, 3), round(elapsed * days, 3)]),
    // the engine is out from `from` to `to`; then the guidance takes over
    outage: { from: round(meta.outage_start * days, 3), to: round(meta.handover_time * days, 3) },
    handover: round(handover.at, 3),
    // the scene's toggles, which show or hide the flight of a method (the tick boxes of the page), with how each
    // method ends: its distance to the target orbit, and, if that is within the tolerance, the fuel it adds and when
    // it arrives
    methods: scene.controls.filter((control) => control.kind === 'toggle').map(method),
    // the queries of the network with refinement
    queries: Array.from(cache.s0_replan_time.data, (time) => ({ at: round(secondsAt(time), 3), day: round(time * days, 3) })),
    arrival: { at: round(secondsAt(flownTime.at(-1)), 3), day: round(flownTime.at(-1) * days, 3) },
    flown: curve(flownTime, cache.s0_flown_switching.data, 1),
    // the plan the spacecraft was on before the outage
    nominal: curve(cache.heo_l2_nominal_time.data, cache.heo_l2_nominal_switching.data, 3),
    // what the text of the page says about the example
    facts: { outageDays: round(meta.outage_duration * days, 1), tolerance: meta.tolerance },
  };
  const file = path.join(root, 'src/data/guidance.json');
  await writeFile(file, `${JSON.stringify(guidance)}\n`);
  console.log(`export-scenes: ${path.relative(root, file)}: ${guidance.queries.length} queries, ${guidance.flown.length} samples flown, ${(JSON.stringify(guidance).length / 1024).toFixed(0)} KiB`);
}
