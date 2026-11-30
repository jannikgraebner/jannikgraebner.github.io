// adapts the TyCHO scenes of the research page (public/research/<id>.tys, see scripts/research/export-scenes.mjs) to
// the figure that shows them. each scene was laid out for a slide, its stage, with its texts, markers, and lines in
// CSS pixels for that size. the page lays a scene out at the width of its figure instead, hence it scales these sizes
// with the width; below NARROW px it also stacks the panels (or keeps the main one) and moves the titles and legends,
// so that the scene reads on a phone. colors of a scene that do not read on the site's other background are swapped
// per theme; the viewer itself swaps the scene's foreground and background (its `theme` attribute)

export type SceneId = 'reverse-diffusion' | 'homotopy' | 'guidance';
export type Variant = 'wide' | 'narrow';
export type Theme = 'light' | 'dark';

// a scene document is JSON (spec/tycho-scene.md of TyCHO); the adapters below edit the few keys they know by name
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Scene = Record<string, any>;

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
  wide?(scene: Scene): void;
  narrow?(scene: Scene): void;
  // the diameters in CSS px of these bodies at any width, in place of their scaled sizes
  bodies?: Record<string, number>;
  colors?: Partial<Record<Theme, Record<string, string>>>;
}

const MIN_SCALE = 0.5;

// texts are not scaled below this size in CSS px (nor above the size they were written at)
export const MIN_TEXT = 10;
const TEXTS = new Set(['label', 'text', 'legend', 'axes']);

export const specs: Record<SceneId, SceneSpec> = {
  // the deck's slide 4: the synodic frame on the left, the cloud of samples in PCA space on the right, on a stage of
  // 1534 x 716 px
  'reverse-diffusion': {
    ratio: { wide: 716 / 1534, narrow: 1.72 },
    reference: { wide: 1180, narrow: 560 },
    // scaled with the figure, the Moon would shrink to a gray dot of 8 px, too small to show its image
    bodies: { earth: 16, moon: 13 },
    narrow(scene) {
      scene.initial.layout = column('left', 'right', 0.5);
      const [synodic, pca, counter] = scene.overlays;
      synodic.at = [0.5, 0.022];
      counter.at = [0.5, 0.058];
      pca.at = [0.5, 0.522];
      pca.text = 'Costates in PCA space';
      scene.views.synodic.margin = { top: 0.16 };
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

// the scene for a figure of the given width on a page of the given theme, as the text the viewer loads
export function adapt(id: SceneId, source: Scene, width: number, theme: Theme): string {
  const spec = specs[id];
  const scene: Scene = structuredClone(source);
  if (variantOf(width) === 'narrow') spec.narrow?.(scene);
  else spec.wide?.(scene);
  const scale = scaleOf(id, width);
  // lines thin out more slowly than the drawing shrinks, so that they stay visible on a phone
  resize(scene, scale, 0.4 + 0.6 * scale);
  if (spec.bodies) sizeBodies(scene, spec.bodies);
  const colors = spec.colors?.[theme];
  if (colors) recolor(scene, colors);
  return JSON.stringify(scene);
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
