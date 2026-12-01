// shows a TyCHO scene of the research page in its figure (src/components/TychoFigure.astro). when the figure first
// nears the view, it loads the runtime (public/vendor/tycho/tycho.js, once per page), the scene, and its data, and
// puts a <tycho-viewer> in the figure, which plays while it is in view (unless the visitor prefers reduced motion)
// and has its own play, pause, scrubber, and speed. the scene is adapted to the figure's width and the site's theme
// and colors (./scenes.ts, ./palette.ts), its bodies get pictures of the screen's pixels (./bodies.ts), and it is
// adapted again when any of these changes enough to matter
import { currentTheme } from '../theme';
import { drawRatio, withBodyPictures } from './bodies';
import { sitePalette } from './palette';
import { adapt, colorsOf, scaleOf, specs, tokensOf, variantOf, type Scene, type SceneId, type Theme, type Variant } from './scenes';
import { clockFollows, nameEnds, sliderCss, sweepOnce } from './slider';

const RUNTIME = '/vendor/tycho/tycho.js';

interface Viewer extends HTMLElement {
  load(scene: string, data: Uint8Array): Promise<void>;
  seek(seconds: number): void;
}

let runtime: Promise<void> | null = null;

function loadRuntime(): Promise<void> {
  runtime ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = RUNTIME;
    script.onload = () => void customElements.whenDefined('tycho-viewer').then(() => resolve());
    script.onerror = () => {
      runtime = null;
      reject(new Error(`could not load ${RUNTIME}`));
    };
    document.head.append(script);
  });
  return runtime;
}

// what the site leaves out of the viewer's own page: the scene's title and the panel headers (the figure has its own
// heading and text), and the gutter's color, which the viewer draws over the scene's texts. a scene with inputs
// keeps them, in a row over the panels. the playback bar and the sliders lose their box and take the site's
// highlight and line colors (global.css, which reach the viewer's shadow root by inheritance); the focus ring and the
// gutters keep the accent.
// on a touch screen a vertical swipe over a panel scrolls the page, while a sideways drag still turns or pans the
// view and two fingers zoom it
const css = `
  .root {
    --accent: var(--color-highlight); --accent-hover: var(--color-highlight); --accent-press: var(--color-highlight);
    --accent-tint: var(--color-accent-soft); --accent-2: var(--color-accent); --track: var(--color-line);
  }
  footer { padding: 4px 0 0; }
  .cap { min-height: 32px; padding: 0; background: none; border: 0; }
  .cap .scrub { margin: 0 4px; }
  .root.lean { grid-template-rows: 1fr auto auto; }
  .root.lean > header, .root.lean .phead { display: none; }
  :host([data-inputs]) .root.lean { grid-template-rows: auto 1fr auto auto; }
  :host([data-inputs]) .root.lean > header { display: flex; justify-content: center; background: none; border: 0; }
  :host([data-inputs]) .root.lean > header > :not(.vars) { display: none; }
  :host([data-inputs]) .root.lean > header input[type='range'] { width: min(420px, 45vw); }
  :host([data-inputs]) .root.lean > header .field output { display: none; }
  :host([data-inputs]) footer { padding: 0; }
  .root.lean .gutter { background: transparent; pointer-events: none; }
  .pbody, .pbody canvas { touch-action: pan-y !important; }
`;
let sheet: CSSStyleSheet | null = null;

function style(viewer: Viewer) {
  const root = viewer.shadowRoot;
  if (!root) return;
  if (!sheet) {
    sheet = new CSSStyleSheet();
    sheet.replaceSync(css + sliderCss);
  }
  if (!root.adoptedStyleSheets.includes(sheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
}

export function mountTychoFigure(box: HTMLElement) {
  const id = box.dataset.scene as SceneId;
  const spec = specs[id];
  if (!spec) return;

  let source: Scene | null = null;
  let data: Uint8Array | null = null;
  let viewer: Viewer | null = null;
  let shown: { variant: Variant; scale: number; theme: Theme; ratio: number; colors: string } | null = null;
  let pictured: { ratio: number; bytes: Uint8Array } | null = null;
  let busy = false;
  let again = false;

  // the scene's data with the pictures of its bodies for the ratio, or as it is if they cannot be had
  const dataAt = async (scene: Scene, bytes: Uint8Array, ratio: number) => {
    if (!spec.bodies) return bytes;
    if (pictured?.ratio !== ratio) {
      try {
        pictured = { ratio, bytes: await withBodyPictures(bytes, scene, spec.bodies, ratio) };
      } catch (error) {
        console.warn(error);
        return bytes;
      }
    }
    return pictured.bytes;
  };

  // loads the scene into the viewer for the figure's current width, the page's theme and colors, and the screen's
  // pixels, unless what it shows already fits
  const show = async () => {
    if (!source || !data || !viewer) return;
    if (busy) {
      again = true;
      return;
    }
    const width = box.clientWidth;
    const theme = currentTheme();
    viewer.setAttribute('theme', theme);
    const palette = sitePalette(box, tokensOf(id));
    // the colors of the scene that the page's own parts of the figure draw with too (a legend, a strip)
    const colors = colorsOf(id, theme, palette);
    const figure = box.closest<HTMLElement>('.tycho-figure') ?? box;
    for (const [name, color] of Object.entries(spec.swatches ?? {})) figure.style.setProperty(`--scene-${name}`, colors[color] ?? color);
    const want = { variant: variantOf(width), scale: scaleOf(id, width), theme, ratio: drawRatio(), colors: JSON.stringify(palette) };
    const recolored = shown?.colors !== want.colors || (spec.colors !== undefined && shown?.theme !== theme);
    const repictured = spec.bodies !== undefined && shown?.ratio !== want.ratio;
    if (
      shown &&
      shown.variant === want.variant &&
      Math.abs(want.scale / shown.scale - 1) < 0.15 &&
      !recolored &&
      !repictured
    ) {
      return;
    }
    busy = true;
    try {
      const bytes = await dataAt(source, data, want.ratio);
      await viewer.load(adapt(id, source, width, theme, palette), bytes.slice());
      style(viewer);
      shown = want;
      box.dataset.state = 'ready';
      // for the page's own parts of the figure: the viewer has the scene anew, with its variables as the scene has them
      box.dispatchEvent(new CustomEvent('tycho:load'));
    } catch (error) {
      box.dataset.state = 'error';
      console.error(error);
    } finally {
      busy = false;
      if (again) {
        again = false;
        void show();
      }
    }
  };

  const start = async () => {
    box.dataset.state = 'loading';
    try {
      const [, scene, bytes] = await Promise.all([
        loadRuntime(),
        fetch(`/research/${id}.tys`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${r.status} ${r.url}`)))),
        fetch(`/research/${id}.tyd`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status} ${r.url}`)))),
      ]);
      source = scene as Scene;
      data = new Uint8Array(bytes);
    } catch (error) {
      box.dataset.state = 'error';
      console.error(error);
      return;
    }
    viewer = document.createElement('tycho-viewer') as Viewer;
    viewer.setAttribute('lean', '');
    // a scene whose clock the page holds where its slider is has nothing to play
    if (spec.slider?.clock === undefined) viewer.setAttribute('autoplay', '');
    if (spec.inputs) viewer.dataset.inputs = '';
    if (spec.slider) nameEnds(viewer, spec.slider.ends);
    viewer.setAttribute('aria-label', box.dataset.label ?? '');
    box.append(viewer);
    style(viewer);
    await show();
    if (spec.slider?.clock !== undefined) clockFollows(box, viewer, spec.slider.clock);
    if (spec.slider) sweepOnce(box, viewer, spec.slider.sweep);

    let timer = 0;
    new ResizeObserver(() => {
      clearTimeout(timer);
      timer = window.setTimeout(() => void show(), 250);
    }).observe(box);
    document.addEventListener('themechange', () => void show());
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => void show());
    // another screen or another zoom has other pixels, hence other pictures of the bodies
    const watchRatio = () => {
      const pixels = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      pixels.addEventListener(
        'change',
        () => {
          void show();
          watchRatio();
        },
        { once: true },
      );
    };
    if (spec.bodies) watchRatio();
  };

  // the mouse wheel and a trackpad's two-finger scroll scroll the page over a figure, as everywhere else; a pinch
  // on a trackpad (a wheel event with ctrlKey) or Ctrl or Cmd with the wheel still zooms the view under the pointer
  box.addEventListener(
    'wheel',
    (event) => {
      if (!event.ctrlKey && !event.metaKey) event.stopPropagation();
    },
    { capture: true },
  );

  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        void start();
      }
    },
    { rootMargin: '400px 0px' },
  );
  observer.observe(box);
}
