// adapts the TyCHO scenes of the research page (public/research/<id>.tys, see scripts/research/export-scenes.mjs) to
// the figure that shows them. each scene was laid out for a slide, its stage, with its texts, markers, and lines in
// CSS pixels for that size. the page lays a scene out at the width of its figure instead, hence it scales these sizes
// with the width; below NARROW px it also stacks the panels (or keeps the main one) and moves the titles and legends,
// so that the scene reads on a phone. colors of a scene are swapped for the site's own (the page reads them from its
// CSS, ./palette.ts), or per theme where they do not read on the site's other background; the viewer itself swaps the
// scene's foreground and background (its `theme` attribute)

import { readable } from './colors.ts';

export type SceneId = 'reverse-diffusion' | 'homotopy' | 'guidance';
export type Variant = 'wide' | 'narrow';
export type Theme = 'light' | 'dark';

// a scene document is JSON (spec/tycho-scene.md of TyCHO); the adapters below edit the few keys they know by name
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Scene = Record<string, any>;

// colors of the site, as #rrggbb by the name of their CSS custom property (global.css)
export type Palette = Record<string, string>;

// the page's background, and the least contrast to it of a color a scene takes from the site (WCAG's for text): one
// with less, e.g. the teal on the dark page, is drawn as much lighter or darker as it takes (./colors.ts)
export const BACKGROUND = '--color-bg';
export const LINE_CONTRAST = 4.5;

// figures narrower than this (in CSS px) get the narrow variant; global.css switches the figure's height at the
// same width with a container query
export const NARROW = 640;

export interface SceneSpec {
  // the height of the panels as a fraction of the figure's width, per variant
  ratio: Record<Variant, number>;
  // the width in CSS px at which the scene's sizes are kept as written, per variant. a figure of width w scales
  // them by w / reference, within [MIN_SCALE, 1]
  reference: Record<Variant, number>;
  // the scene's inputs, e.g. a slider, are shown in a row over the panels
  inputs?: boolean;
  // changes to the scene at any width, made before those of the variant (and in the scene's still, ./stills.ts)
  tune?(scene: Scene): void;
  wide?(scene: Scene): void;
  narrow?(scene: Scene): void;
  // the diameters in CSS px of these bodies at any width, in place of their scaled sizes: whole numbers, since the
  // page swaps in pictures of exactly that size (./bodies.ts)
  bodies?: Record<string, number>;
  // colors of the scene that take a color of the site: the name of its CSS custom property
  tokens?: Record<string, string>;
  // colors of the scene that are swapped for another on the light or the dark page
  colors?: Partial<Record<Theme, Record<string, string>>>;
}

const MIN_SCALE = 0.5;

// texts are not scaled below this size in CSS px (nor above the size they were written at)
export const MIN_TEXT = 10;
const TEXTS = new Set(['label', 'text', 'legend', 'axes']);

// the spiral out of GTO in the reverse diffusion: its opacity, and its width as a fraction of the scene's
const SPIRAL = { opacity: 0.5, width: 0.8 };

// the one color of the figures that the site does not have: a soft red, for what stands out or goes wrong
const RED = { light: '#c4473a', dark: '#e8705f' };

// the part of the synodic frame that the reverse diffusion shows: the manifold, the Moon, and nine in ten of the
// trajectories fit into it (the scene's own window holds every trajectory, and leaves the drawing small). its width in
// the frame's units (the distance from the Earth to the Moon) is larger where the panel is wider than high, on a phone
const FRAME = { center: [0.235, -0.1], width: { wide: 1.8, narrow: 2.08 } };

// in place of a color of the scene, the page's muted gray (a gray of its own where there is no page)
const QUIET = '#7f8490';

// the titles of the panels are smaller than the scene's and in the muted gray, so that they read as labels
const TITLE_SIZE = 0.86;

// a label of the synodic frame: its text, the point it is at (in the frame's units), its place next to the point (the
// offset in px of the stage), the color of the scene it takes (the foreground's if none), and the seconds on the
// scene's clock from which to which it shows
interface Note {
  text: string;
  point: [number, number];
  offset: [number, number];
  align: 'start' | 'center' | 'end';
  baseline: 'top' | 'middle' | 'bottom';
  color?: string;
  from: number;
  to: number;
}

const NOTE = { size: 20, fade: 0.4 };
// the lines of the synodic frame, one after the other while the sample is still noise, and the sample's trajectory once
// it has settled. the Earth and the Moon, which their pictures show, have none (Jannik, Dec 2026)
const NOTES: Note[] = [
  { text: 'GTO spiral', point: [-0.03, -0.317], offset: [0, 12], align: 'center', baseline: 'top', color: '#1e90ff', from: 0.6, to: 3.0 },
  { text: 'Halo orbit', point: [0.84, 0.061], offset: [0, -12], align: 'center', baseline: 'bottom', color: '#9370db', from: 2.6, to: 5.0 },
  { text: 'Stable manifold', point: [-0.034, -0.773], offset: [16, -6], align: 'start', baseline: 'middle', color: '#ff8c00', from: 4.6, to: 7.2 },
  { text: 'Sampled trajectory', point: [0.45, 0.4], offset: [14, 0], align: 'start', baseline: 'middle', from: 19.6, to: 22.1 },
];

// the label layer of a note: it fades in and out, on a box of the page's color so that it reads over the lines
function note({ text, point, offset, align, baseline, color, from, to }: Note): Scene {
  return {
    kind: 'label',
    text,
    at: { point: [...point, 0] },
    offset,
    align,
    baseline,
    size: NOTE.size,
    ...(color ? { color } : {}),
    box: { fill: '#000000', opacity: 0.8 },
    opacity: { keys: [[from, 0], [from + NOTE.fade, 1], [to - NOTE.fade, 1], [to, 0]] },
  };
}

// where the names of the axes of the PCA box go once the numbers of its ticks are gone: about where the numbers were,
// at the middle of an edge of the box (which spans -2 to 2 across and -1.7 to 1.5 in height)
const AXES: Record<string, [number, number, number]> = {
  PC1: [0, -2.45, -1.75],
  PC2: [2.45, 0, -1.75],
  PC3: [-2.5, -2.5, -0.1],
};

export const specs: Record<SceneId, SceneSpec> = {
  // the deck's slide 4: the synodic frame on the left, the cloud of samples in PCA space on the right, on a stage of
  // 1534 x 716 px
  'reverse-diffusion': {
    ratio: { wide: 716 / 1534, narrow: 1.72 },
    reference: { wide: 1180, narrow: 560 },
    // large enough to show their pictures, yet small next to the orbits (to scale, the Moon would be a dot of 2 px)
    bodies: { earth: 12, moon: 8 },
    // the lines take the colors of the manifolds behind the page: the stable manifold its teal, the halo orbit the
    // page's orange. the spiral out of GTO, the same for every sample, is gray
    tokens: {
      '#1e90ff': '--color-muted',
      '#ff8c00': '--manifold-stable',
      '#9370db': '--manifold-unstable',
      [QUIET]: '--color-muted',
    },
    // the spacecraft and the sample it belongs to: a softer red than the scene's, which glares on either page
    colors: {
      light: { '#ff0000': RED.light, '#ff4d4d': RED.light },
      dark: { '#ff0000': RED.dark, '#ff4d4d': RED.dark },
    },
    tune(scene) {
      const [synodicTitle, pcaTitle, counter] = scene.overlays;
      // the axes of the panel already say that it is the space of the principal components
      pcaTitle.text = 'Costate distribution';
      // the scene's "n = 580" does not say what counts down
      counter.text = ['Diffusion step n = ', ...counter.text.slice(1)];
      for (const title of [synodicTitle, pcaTitle]) {
        title.size *= TITLE_SIZE;
        title.color = QUIET;
      }

      const { synodic, pca } = scene.views;
      for (const layer of synodic.layers) {
        // the spiral steps back behind the sample's trajectory
        if (layer.sets?.set === 'gto') {
          layer.opacity = SPIRAL.opacity;
          layer.width *= SPIRAL.width;
        }
      }
      synodic.layers.push(...NOTES.map(note));

      // the values of the principal components say little: the box keeps its grid and the names of its axes
      pca.layers = pca.layers.filter((layer: Scene) => !(layer.kind === 'label' && /^[−-]?\d/.test(layer.text)));
      for (const layer of pca.layers) {
        if (layer.kind === 'label' && AXES[layer.text]) layer.at = { point: AXES[layer.text] };
      }
    },
    wide(scene) {
      scene.views.synodic.camera = frame(FRAME.width.wide);
    },
    narrow(scene) {
      scene.initial.layout = column('left', 'right', 0.5);
      const [synodic, pca, counter] = scene.overlays;
      synodic.at = [0.5, 0.022];
      counter.at = [0.5, 0.058];
      pca.at = [0.5, 0.522];
      scene.views.synodic.margin = { top: 0.16 };
      scene.views.synodic.camera = frame(FRAME.width.narrow);
      scene.views.pca.margin = { top: 0.09 };
    },
  },
  // the homotopy from Jupiter-Europa to Saturn-Titan: a transfer of the step on the left, the MALA samples of the
  // step in time of flight and fuel on the right, and the slider of the homotopy parameter h over them
  homotopy: {
    ratio: { wide: 0.4, narrow: 1.62 },
    reference: { wide: 1240, narrow: 600 },
    inputs: true,
    // stacked, the legend of the samples would reach up into the ticks of the time of flight at the width of the text;
    // in a row under the axis title (raised a little for it) it starts further left to fit down to NARROW px
    wide(scene) {
      const samplesLegend = scene.overlays[3];
      samplesLegend.columns = 3;
      samplesLegend.column_spacing = 1;
      samplesLegend.at = [0.35, samplesLegend.at[1]];
      scene.views.objectives.margin = { ...scene.views.objectives.margin, bottom: 0.25 };
    },
    narrow(scene) {
      scene.initial.layout = column('left', 'right', 0.48);
      const [transferTitle, samplesTitle, transferLegend, samplesLegend] = scene.overlays;
      transferTitle.at = [0.5, 0.02];
      samplesTitle.at = [0.5, 0.5];
      transferLegend.at = [0.02, 0.47];
      samplesLegend.at = [0.02, 0.985];
      scene.views.transfer.margin = { top: 0.06, bottom: 0.2 };
      scene.views.objectives.margin = { left: 0.16, right: 0.04, top: 0.14, bottom: 0.36 };
    },
  },
  // the recovery of sample 0663 (Auto_GNC, written by scripts/tycho/ at 1280 x 720 px): the trajectory on the left,
  // the costates of the network's queries on the right. a phone shows the trajectory alone
  guidance: {
    ratio: { wide: 720 / 1280, narrow: 1.08 },
    // its legends and labels are packed tightly around the five panels, hence it keeps the proportions of its stage
    reference: { wide: 1280, narrow: 560 },
    // at the width of the text, the legend of the costates would run past the right edge; it starts further left,
    // where the legend of the trajectory has ended, with its columns closer
    wide(scene) {
      const costates = scene.overlays[1];
      costates.at = [0.6, costates.at[1]];
      costates.column_spacing = 0.6;
    },
    narrow(scene) {
      scene.initial.layout = { kind: 'panel', id: 'trajectory' };
      scene.initial.panels = { trajectory: scene.initial.panels.trajectory };
      const [legend, , status] = scene.overlays;
      legend.at = [0.02, 0.012];
      legend.columns = 2;
      status.at = [0.02, 0.24];
      scene.overlays = [legend, status];
      scene.views.trajectory.margin = { top: 0.29 };
      // the clock's reading moves from the top right corner, where the legend now is, to the bottom right
      for (const layer of scene.views.trajectory.layers) {
        if (layer.kind === 'label' && layer.at?.screen) {
          layer.at = { screen: [0.98, 0.97] };
          layer.baseline = 'bottom';
        }
      }
    },
    // the scene was made for a white page: its dark blue and dark gray texts are lightened on the dark page
    colors: { dark: { '#1f4e79': '#86b6e8', '#333333': '#c4c4c4' } },
  },
};

export function variantOf(width: number): Variant {
  return width < NARROW ? 'narrow' : 'wide';
}

export function scaleOf(id: SceneId, width: number): number {
  const reference = specs[id].reference[variantOf(width)];
  return Math.min(1, Math.max(MIN_SCALE, width / reference));
}

// the custom properties of the page that a scene's colors depend on
export function tokensOf(id: SceneId): string[] {
  const tokens = Object.values(specs[id].tokens ?? {});
  return tokens.length > 0 ? [...new Set([...tokens, BACKGROUND])] : [];
}

// the colors of a scene to swap on a page of the given theme: its spec's tokens that the palette has, readable on the
// palette's background, then the spec's own for the theme
export function colorsOf(id: SceneId, theme: Theme, palette: Palette = {}): Record<string, string> {
  const spec = specs[id];
  const colors: Record<string, string> = {};
  const background = palette[BACKGROUND];
  for (const [color, token] of Object.entries(spec.tokens ?? {})) {
    if (palette[token]) colors[color] = background ? readable(palette[token], background, LINE_CONTRAST) : palette[token];
  }
  return { ...colors, ...spec.colors?.[theme] };
}

// the scene for a figure of the given width on a page of the given theme and with the given colors, as the text the
// viewer loads
export function adapt(id: SceneId, source: Scene, width: number, theme: Theme, palette: Palette = {}): string {
  const spec = specs[id];
  const scene: Scene = structuredClone(source);
  spec.tune?.(scene);
  if (variantOf(width) === 'narrow') spec.narrow?.(scene);
  else spec.wide?.(scene);
  const scale = scaleOf(id, width);
  // lines thin out more slowly than the drawing shrinks, so that they stay visible on a phone
  resize(scene, scale, 0.4 + 0.6 * scale);
  if (spec.bodies) sizeBodies(scene, spec.bodies);
  recolor(scene, colorsOf(id, theme, palette));
  return JSON.stringify(scene);
}

// a camera on the plane of a view that shows `width` of the view's units around FRAME's center
function frame(width: number) {
  return { kind: 'plane', keys: [{ at: 0, width, center: FRAME.center }] };
}

function column(top: string, bottom: string, ratio: number) {
  return { kind: 'split', dir: 'col', ratio, a: { kind: 'panel', id: top }, b: { kind: 'panel', id: bottom } };
}

// the keys whose numbers are in data units or are state, not CSS px: a camera's window, the clocks, the data
const UNSCALED = new Set(['camera', 'clock', 'track_sets', 'initial', 'variables', 'controls', 'stages', 'frames']);

// the factor by which a text written at `size` px is scaled where the drawing is scaled by `scale`: the same, but not
// below MIN_TEXT px, and never enlarged
export function textScale(size: number, scale: number): number {
  return Math.max(scale, Math.min(1, MIN_TEXT / size));
}

// multiplies every size in CSS px by `scale` (markers, heads, bodies) and every line width by `lines`. a text (a
// label, a title, a legend, the ticks of axes) is scaled by its own textScale instead, together with its offset and
// what it holds, e.g. a legend's markers
export function resize(node: unknown, scale: number, lines: number): void {
  if (Array.isArray(node)) {
    for (const item of node) resize(item, scale, lines);
    return;
  }
  if (node === null || typeof node !== 'object') return;
  const object = node as Record<string, unknown>;
  if (typeof object.kind === 'string' && TEXTS.has(object.kind) && typeof object.size === 'number') {
    scale = textScale(object.size, scale);
  }
  for (const [key, value] of Object.entries(object)) {
    if (UNSCALED.has(key)) continue;
    if (typeof value === 'number') {
      if (key === 'size' || key === 'edge_width') object[key] = value * scale;
      else if (key === 'width') object[key] = value * lines;
    } else if (key === 'offset' && Array.isArray(value) && value.every((v) => typeof v === 'number')) {
      object[key] = value.map((v) => v * scale);
    } else resize(value, scale, lines);
  }
}

// gives the body layers of the listed bodies their diameter in CSS px
export function sizeBodies(scene: Scene, bodies: Record<string, number>): void {
  for (const view of Object.values(scene.views ?? {}) as Scene[]) {
    for (const layer of view.layers ?? []) {
      if (layer.kind === 'body' && bodies[layer.body] !== undefined) layer.size = bodies[layer.body];
    }
  }
}

// swaps every color string of the scene that `colors` lists (keys in lower case)
export function recolor(node: unknown, colors: Record<string, string>): void {
  if (Array.isArray(node)) {
    node.forEach((item, i) => {
      if (typeof item === 'string' && colors[item.toLowerCase()]) node[i] = colors[item.toLowerCase()];
      else recolor(item, colors);
    });
    return;
  }
  if (node === null || typeof node !== 'object') return;
  const object = node as Record<string, unknown>;
  for (const [key, value] of Object.entries(object)) {
    if (typeof value === 'string' && colors[value.toLowerCase()]) object[key] = colors[value.toLowerCase()];
    else recolor(value, colors);
  }
}
