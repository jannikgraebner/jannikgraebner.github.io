// the still pictures of the home page's research teasers (src/assets/research/<scene>-<theme>.webp): one panel of a
// project's TyCHO scene at one moment, without its titles, legends, and labels, which would not read at that size.
// scripts/research/stills.mjs has the viewer draw each of them, for the light and the dark page, and saves the pictures
import { colorsOf, recolor, resize, sizeBodies, specs, type Palette, type Scene, type SceneId, type Theme } from './scenes.ts';

// the size in CSS px a still is laid out at, the widest a teaser shows it, and how many pixels per CSS px it has
export const STILL = { width: 240, height: 180, density: 3 } as const;

export const THEMES: Theme[] = ['light', 'dark'];

export const picture = (scene: SceneId, theme: Theme) => `${scene}-${theme}.webp`;

export interface Still {
  // the panel of the scene that is kept
  panel: string;
  // where the scene stands: the seconds on its clock, and the values of its variables
  at?: number;
  variables?: Record<string, number>;
  // the factor for the scene's sizes in CSS px (markers, bodies; its lines thin out more slowly, as in ./scenes.ts)
  scale: number;
  // the diameters in CSS px of these bodies, in place of their scaled sizes (whole numbers, as in ./scenes.ts)
  bodies?: Record<string, number>;
  // track sets whose layers are left out, e.g. the frame of a panel the still does not show
  without?: string[];
  // the part of the view's plane that is shown, in the view's units, in place of the view's own window
  window?: { width: number; center: [number, number] };
  // the blank around the drawing, as fractions of the picture
  margin?: Partial<Record<'top' | 'right' | 'bottom' | 'left', number>>;
}

const MARGIN = { top: 0.06, right: 0.06, bottom: 0.06, left: 0.06 };

export const stills: Record<SceneId, Still> = {
  // the trajectory the sample has become once its noise is removed (n = 0), from the manifold's tip to the Moon
  'reverse-diffusion': {
    panel: 'left',
    at: 22.4,
    scale: 0.45,
    bodies: { earth: 9, moon: 6 },
    window: { width: 1.95, center: [0.27, -0.105] },
  },
  // the example transfer halfway from Jupiter-Europa to Saturn-Titan, centered on the moon
  // (the moon is Europa turning into Titan: the scene's clock stands where the slider is, ./scenes.ts)
  homotopy: {
    panel: 'left',
    variables: { h: 0.5 },
    at: 0.5,
    scale: 0.6,
    bodies: { europa: 9, titan: 9 },
    window: { width: 0.39, center: [0, 0] },
  },
  // the flights of the two methods the scene starts with, once the network with refinement has arrived
  guidance: {
    panel: 'flights',
    at: 21,
    scale: 0.42,
    bodies: { earth: 10, moon: 5 },
    window: { width: 1.82, center: [0.34, -0.03] },
  },
};

const TEXTS = new Set(['label', 'text', 'legend', 'axes']);

// the scene of a still on a page of the given theme and with the given colors, as the text the viewer loads
export function stillScene(id: SceneId, source: Scene, theme: Theme, palette: Palette = {}): string {
  const still = stills[id];
  const scene: Scene = structuredClone(source);
  specs[id].tune?.(scene);
  const panel = scene.initial.panels[still.panel];
  if (!panel) throw new Error(`stills: the scene ${id} has no panel ${still.panel}`);
  scene.initial.layout = { kind: 'panel', id: still.panel };
  scene.initial.panels = { [still.panel]: panel };
  scene.initial.variables = { ...scene.initial.variables, ...still.variables };
  scene.overlays = [];
  const view = scene.views[panel.view];
  view.layers = view.layers.filter((layer: Scene) => !TEXTS.has(layer.kind) && !still.without?.includes(layer.sets?.set));
  view.margin = { ...MARGIN, ...still.margin };
  if (still.window) view.camera = { kind: 'plane', keys: [{ at: 0, ...still.window }] };
  resize(scene, still.scale, 0.4 + 0.6 * still.scale);
  if (still.bodies) sizeBodies(scene, still.bodies);
  recolor(scene, colorsOf(id, theme, palette));
  return JSON.stringify(scene);
}
