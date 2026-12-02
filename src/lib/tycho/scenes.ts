// adapts the TyCHO scenes of the research page (public/research/<id>.tys, see scripts/research/export-scenes.mjs) to
// the figure that shows them. each scene was laid out for a slide, its stage, with its texts, markers, and lines in
// CSS pixels for that size. the page lays a scene out at the width of its figure instead, hence it scales these sizes
// with the width; below NARROW px it also stacks the panels (or keeps the main one) and moves the titles and legends,
// so that the scene reads on a phone. colors of a scene are swapped for the site's own (the page reads them from its
// CSS, ./palette.ts), or per theme where they do not read on the site's other background; the viewer itself swaps the
// scene's foreground and background (its `theme` attribute)

import { readable } from './colors.ts';
import { LEFT_OUT, STARTS_WITH } from './guidance.ts';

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
  // how the page presents the scene's one slider (./slider.ts): the names of its two ends, shown beside it in place of
  // its label, and the seconds of the one pass through its steps when the figure comes into view. with `clock`, the
  // page also holds the scene's clock, of that many seconds, at the slider's share of its range, so that what the
  // scene keys on its clock (a fade) follows the slider
  slider?: { ends: [string, string]; sweep: number; clock?: number };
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
  // the share of the stage's height, from its bottom, that the page's own parts cover (the viewer draws nothing there)
  strip?: Record<Variant, number>;
  // colors of the scene that the page draws with too: the figure gives each to its box as --scene-<name>, as swapped
  swatches?: Record<string, string>;
}

const MIN_SCALE = 0.5;

// texts are not scaled below this size in CSS px (nor above the size they were written at)
export const MIN_TEXT = 10;
const TEXTS = new Set(['label', 'text', 'legend', 'axes']);

// the spiral out of GTO in the reverse diffusion: its opacity, and its width as a fraction of the scene's
const SPIRAL = { opacity: 0.5, width: 0.8 };

// the one color of the figures that the site does not have: a soft red, for what stands out or goes wrong
const RED = { light: '#c4473a', dark: '#e8705f' };

// the widths of the guidance scene's lines as a fraction of the slide's
const LIGHTER = 0.8;
// the guidance scene: what its flights span in DU of the rotating frame (the nominal plan from the initial orbit to
// the L2 halo orbit, and every method's flight), and the share of a wide stage's width that the page's fuel takes
// beside them (GuidanceStrip.astro has the same share)
const FLIGHTS: Box = { x: [-0.54, 1.22], y: [-0.46, 0.41] };
export const BESIDE = 0.2;

// the part of the synodic frame that the reverse diffusion shows: the manifold, the Moon, and nine in ten of the
// trajectories fit into it (the scene's own window holds every trajectory, and leaves the drawing small). its width in
// the frame's units (the distance from the Earth to the Moon) is larger where the panel is wider than high, on a phone
const FRAME = { center: [0.235, -0.1], width: { wide: 1.8, narrow: 2.08 } };

// in place of a color of the scene, the page's muted gray (a gray of its own where there is no page)
const QUIET = '#7f8490';

// the titles of the panels are smaller than the scene's and in the muted gray, so that they read as labels
const TITLE_SIZE = 0.86;

// the homotopy's transfer in the units of its rotating frame, around the moon at the origin: the initial DRO, the
// largest of its orbits, at the step where it is largest (h = 0), with a little room. stacked, the transfer's panel
// takes SPLIT of the stage's height
const ORBITS: Box = { x: [-0.082, 0.082], y: [-0.152, 0.152] };
const SPLIT = 0.48;
// beside the plot, the orbits stand a little right of the middle of their panel, which has the step and the number of
// revolutions at its top left
const ORBITS_AND_TEXTS: Box = { x: [-0.125, ORBITS.x[1]], y: ORBITS.y };
// where the title of the fuel axis starts, in px of the slide left of the axis: over the first digit of its numbers
const FUEL_TITLE_START = -42;

// the view of a scene's data that holds the picture of a body which the page adds to the scene (./bodies.ts puts it
// there)
export const imageOf = (name: string) => `bodies/${name}/image`;

// the moon at the origin of the homotopy's frame: Europa at one end of the slider, Titan at the other (Jannik's
// idea, Dec 2026). the scene, which draws a dot there, gets the two moons as bodies with pictures: Europa's, and over
// it Titan's, which fades in along the scene's clock. the scene has no use for its clock (one step), so the page
// gives it SLIDER_CLOCK seconds and holds it where the slider is. Europa shows in full until EUROPA_UNTIL of them
// and is gone at the end, where Titan alone is left (its picture, with haze at the limb, does not cover Europa's
// to the last pixel). the moons are far larger than to scale (about 4 px), yet small within the target orbit
const MOONS = { europa: 14, titan: 14 };
const SLIDER_CLOCK = 1;
const EUROPA_UNTIL = 0.7;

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
    // higher than the slide (0.4), so that the transfer, which is higher than wide, is drawn larger
    ratio: { wide: 0.48, narrow: 1.62 },
    reference: { wide: 1240, narrow: 600 },
    inputs: true,
    // "Homotopy parameter h" says little by itself: the slider goes from one system to the other
    slider: { ends: ['Jupiter–Europa', 'Saturn–Titan'], sweep: 6.5, clock: SLIDER_CLOCK },
    bodies: MOONS,
    // the lines take the site's colors, as in the other figures: the orbit the transfer reaches is the page's orange
    // (as the target orbits there), the one it leaves the teal, and the feasible samples the muted gray
    tokens: {
      '#c07a3a': '--manifold-stable',
      '#5468ff': '--manifold-unstable',
      '#9a9a9a': '--color-muted',
      [QUIET]: '--color-muted',
    },
    // the example whose transfer is shown is the soft red, as the sample of the reverse diffusion. the Pareto-optimal
    // samples take the scene's foreground, which the viewer draws in the page's ink, as it does the transfer
    colors: {
      light: { '#ec8714': RED.light, '#6a6aff': '#ffffff' },
      dark: { '#ec8714': RED.dark, '#6a6aff': '#ffffff' },
    },
    tune(scene) {
      // the moon's dot gives way to the pictures of the two moons
      scene.clock = { ...scene.clock, seconds: SLIDER_CLOCK };
      scene.bodies = { ...scene.bodies };
      for (const name of Object.keys(MOONS)) scene.bodies[name] = { frame: 'rot', position: [0, 0, 0], image: imageOf(name) };
      const { layers } = scene.views.transfer;
      layers.splice(
        layers.findIndex((layer: Scene) => layer.sets?.set === 'secondary'),
        1,
        { kind: 'body', body: 'europa', size: MOONS.europa, opacity: { keys: [[0, 1], [EUROPA_UNTIL, 1], [SLIDER_CLOCK, 0]] } },
        { kind: 'body', body: 'titan', size: MOONS.titan, opacity: { keys: [[0, 0], [SLIDER_CLOCK, 1]] } },
      );

      const [transferTitle, samplesTitle, transferLegend, samplesLegend] = scene.overlays;
      // the text above the figure says that MALA drew the samples; the panel shows the feasible ones
      samplesTitle.text = 'Feasible samples at this step';
      for (const title of [transferTitle, samplesTitle]) {
        title.size *= TITLE_SIZE;
        title.color = QUIET;
      }
      // the transfer is the one solid line, under a title that names it; and the two points sit on the orbits that
      // the legend names
      transferLegend.entries = transferLegend.entries.filter((entry: Scene) => entry.label !== 'Transfer');
      for (const entry of transferLegend.entries) entry.label = entry.label.replace(/, (departure|arrival)$/, '');
      // one word for what the left panel shows
      for (const entry of samplesLegend.entries) {
        if (entry.label === 'Example trajectory') entry.label = 'Example transfer';
      }
      // the axes in words, as the caption has them. the fuel's title starts over the numbers of its axis, since it
      // is too long to be centered on the axis without leaving the panel
      for (const layer of scene.views.objectives.layers) {
        if (layer.kind !== 'label') continue;
        const [first] = [layer.text].flat();
        if (first === '\u{1d70f}') layer.text = ['Time of flight ', ...layer.text];
        else if (typeof first === 'string' && first.startsWith('\u0394')) {
          layer.text = `Fuel use ${layer.text}`;
          layer.align = 'start';
          layer.offset = [FUEL_TITLE_START, layer.offset[1]];
        }
      }
    },
    // stacked, the legend of the samples would reach up into the ticks of the time of flight at the width of the text;
    // in a row under the axis title (raised a little for it) it starts further left to fit down to NARROW px
    wide(scene) {
      const samplesLegend = scene.overlays[3];
      samplesLegend.columns = 3;
      samplesLegend.column_spacing = 1;
      samplesLegend.at = [0.35, samplesLegend.at[1]];
      const { transfer, objectives } = scene.views;
      // the stage is higher than the slide's: the plot keeps the room in px over and under it, and gains the rest
      objectives.margin = { ...objectives.margin, top: 0.08, bottom: 0.21 };
      // the scene's window is as wide as the slide's panel was. the orbits now fill the height between the title and
      // the legend instead
      const margin = { top: 0.09, bottom: 0.15, left: 0.02, right: 0.02 };
      transfer.margin = margin;
      aim(transfer, ORBITS_AND_TEXTS, aspectOf(scene.initial.layout.ratio, specs.homotopy.ratio.wide, margin));
    },
    narrow(scene) {
      scene.initial.layout = column('left', 'right', SPLIT);
      const [transferTitle, samplesTitle, transferLegend, samplesLegend] = scene.overlays;
      transferTitle.at = [0.5, 0.02];
      samplesTitle.at = [0.5, 0.5];
      transferLegend.at = [0.02, 0.47];
      samplesLegend.at = [0.02, 0.985];
      // the scene's window is as wide as the slide's panel was, and a phone's panel is flatter: the orbits ran under
      // the title and the legend. the window now holds them between the two at any width
      const margin = { top: 0.1, bottom: 0.17, left: 0.02, right: 0.02 };
      scene.views.transfer.margin = margin;
      aim(scene.views.transfer, ORBITS, aspectOf(1, specs.homotopy.ratio.narrow * SPLIT, margin));
      scene.views.objectives.margin = { left: 0.16, right: 0.04, top: 0.14, bottom: 0.36 };
    },
  },
  // the deck's slide "Comparison to Baselines: at an early stage, L2" (Auto_GNC's scene a13, on a slide of 1280 x 720
  // px): one Hard engine outage on the transfer to the L2 halo orbit, flown from the end of the outage by several
  // guidance methods, each shown or hidden by a toggle. the page shows the flights alone, without the slide's plot of
  // the distance to the target orbit, its legend, and its clock, and without the network that is not refined. the
  // rest of the figure is the page's own: the tick boxes for the toggles and the legend
  // (src/components/GuidanceLegend.astro), and, over the parts of the stage that the scene leaves empty
  // (src/components/GuidanceStrip.astro), the fuel that the arriving methods add, the network, and the switching
  // function
  guidance: {
    ratio: { wide: 0.64, narrow: 1.46 },
    reference: { wide: 1280, narrow: 620 },
    strip: { wide: 0.365, narrow: 0.64 },
    bodies: { earth: 16, moon: 8 },
    // what sets the scene takes the page's muted gray (the initial orbit, the nominal plan, the outage coast, the
    // libration points), and the flight of the guidance network the page's teal
    tokens: {
      '#ff7f0e': '--color-muted',
      '#a6a6a6': '--color-muted',
      '#737373': '--color-muted',
      '#333333': '--color-muted',
      '#2f86e0': '--manifold-stable',
    },
    // the target orbit is drawn in the foreground's color, as the orbits behind the page are. the three baselines
    // have colors the site lacks: a violet, a brick red, and a gold, chosen per page with the teal so that all four
    // are apart for readers with and without a color vision deficiency (the dataviz validator, all pairs: light
    // #0e6b6f with these, dark #37898d with these)
    colors: {
      light: { '#add8e6': '#000000', '#8d5fd3': '#9372c8', '#a5673f': '#973023', '#2e9e44': '#bb881a' },
      dark: { '#add8e6': '#000000', '#8d5fd3': '#9f7ed6', '#a5673f': '#b1483a', '#2e9e44': '#b18d2a' },
    },
    swatches: { refined: '#2f86e0', pd: '#8d5fd3', lqr: '#a5673f', resolve: '#2e9e44', quiet: '#a6a6a6' },
    tune(scene) {
      const { flights } = scene.views;
      scene.overlays = [];
      scene.initial.layout = { kind: 'panel', id: 'flights' };
      scene.initial.panels = { flights: scene.initial.panels.flights };
      scene.views = { flights };
      // the methods the page leaves out go with their toggles
      const shown = (variable: string | undefined) => variable === undefined || !LEFT_OUT.includes(variable);
      scene.controls = scene.controls.filter((control: Scene) => shown(control.variable));
      for (const variable of LEFT_OUT) delete scene.variables[variable];
      // the flights the page starts with, which are not the slide's
      for (const [variable, toggle] of Object.entries<Scene>(scene.variables)) {
        if (toggle.kind === 'toggle') toggle.default = STARTS_WITH.includes(variable);
      }
      flights.layers = flights.layers.filter((layer: Scene) => shown(layer.visible?.var));
      for (const layer of flights.layers) {
        // on a slide the lines are heavy; in a figure of the page's width they are a little lighter
        if (layer.kind === 'track' && typeof layer.width === 'number') layer.width *= LIGHTER;
      }
    },
    wide(scene) {
      const { strip, ratio } = specs.guidance;
      const { flights } = scene.views;
      // the page's fuel is at the right of the flights, its strip under them
      flights.margin = { top: 0.02, bottom: strip!.wide + 0.02, left: 0.01, right: BESIDE + 0.02 };
      aim(flights, FLIGHTS, aspectOf(1, ratio.wide, flights.margin));
    },
    narrow(scene) {
      const { strip, ratio } = specs.guidance;
      const { flights } = scene.views;
      flights.margin = { top: 0.02, bottom: strip!.narrow + 0.01, left: 0.01, right: 0.01 };
      aim(flights, FLIGHTS, aspectOf(1, ratio.narrow, flights.margin));
    },
  },
};

type Box = { x: [number, number]; y: [number, number] };
type Margin = { top: number; bottom: number; left: number; right: number };

// the width over the height of what a view draws in: a panel that takes `share` of the stage's width, in a stage
// `ratio` times as high as wide, within the view's margins
function aspectOf(share: number, ratio: number, margin: Margin): number {
  return (share * (1 - margin.left - margin.right)) / (ratio * (1 - margin.top - margin.bottom));
}

// points a view's plane camera at a box of the view's frame: the smallest window of the given aspect that holds it
function aim(view: Scene, box: Box, aspect: number): void {
  const [width, height] = [box.x[1] - box.x[0], box.y[1] - box.y[0]];
  const window = { width: Math.max(width, height * aspect), center: [(box.x[0] + box.x[1]) / 2, (box.y[0] + box.y[1]) / 2] };
  view.camera = { kind: 'plane', keys: [{ at: 0, ...window }] };
}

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
