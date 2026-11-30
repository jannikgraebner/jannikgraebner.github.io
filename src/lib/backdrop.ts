// draws invariant manifolds of the Earth-Moon system (src/lib/manifolds/) on the canvas behind the page: the
// tube of an L1 Lyapunov orbit toward the Earth, as in the backdrop `wideRibbon` of the Beeson group's slides
// template (after Amlan Sinha's figures). the orbit is a thin line in the text colour, the flights on its
// unstable manifold are in a warm tone, those on its stable manifold in the accent. the drawing is computed
// once the page is idle and traced over TRACE seconds on the first page of a visit and on every reload; a page
// reached by a link within the visit shows it still, as does every page for a visitor who prefers reduced
// motion. the colours and the strength come from the theme's CSS tokens (--manifold-*, --backdrop-alpha) and
// follow a change of theme
import { MU } from './manifolds/cr3bp.ts';
import { ribbon, type Kind, type Line } from './manifolds/drawings.ts';

// seconds of the trace, and the key under which a visit remembers that it has seen it
const TRACE = 42;
const TRACED = 'backdrop-traced';

// the width of the text column with its padding, --measure and --pad-x of src/styles/global.css
const COLUMN = 44 * 16 + 2 * 24;

// the opacity of a flight, relative to that of the orbit: each is faint, and where they crowd they add up
const FLIGHT = 0.16;

const compute = () => ribbon(0.016, 120, 3);

// the Earth and the Moon are NASA's pictures (see LICENSE), `size` px across: the Moon larger than to scale, so that
// it reads as the Moon, the Earth smaller, so that it stays in the background. each picture is stored at every
// density of DENSITIES, i.e. at that many times its size (picture(); written by scripts/images/bodies.mjs), and the
// one for the screen's density is drawn pixel for pixel, so that it stays sharp. until it has loaded, a body is a
// dot of radius `dot`
export const BODIES = [
  { name: 'earth', size: 28, dot: 3 },
  { name: 'moon', size: 14, dot: 1.6 },
] as const;
export const DENSITIES = [1, 2, 3] as const;
const MOON_SIZE = BODIES[1].size;

// the path under public/ of the picture of a body, `px` pixels across
export const picture = (name: string, px: number) => `/images/${name}-${px}.webp`;

// the stored density for a screen of `dpr` device pixels per CSS px: the next one up, which is scaled down if need be
const densityOf = (dpr: number) => DENSITIES.find((d) => d >= dpr - 0.01) ?? DENSITIES[DENSITIES.length - 1];

// where the drawing sits: the point `at` of the rotating frame is put at the pixel (x, y), at `scale` px per
// unit. the ring (about 0.8 in radius around x = 0.05) frames the text column: centred on the page, it runs
// through both margins, with the L1 orbit in the right one
interface Place {
  at: [number, number];
  x: number;
  y: number;
  scale: number;
}

function place(width: number, height: number): Place {
  const column = Math.min(width, COLUMN);
  const margin = (width - column) / 2;
  const radius = margin > 120 ? column / 2 + 0.55 * margin : 0.42 * width;
  const scale = radius / 0.8;
  // where the Moon would be cut by the right edge, e.g. on a phone, the drawing moves left by up to NUDGE px to
  // show all of it; where it would take more, the Moon is left off the page
  const over = width / 2 + (1 - MU - 0.05) * scale + MOON_SIZE / 2 + 4 - width;
  const x = width / 2 - (over > 0 && over <= NUDGE ? over : 0);
  return { at: [0.05, 0], x, y: height / 2, scale };
}

const NUDGE = 12;

interface Colors {
  orbit: string;
  stable: string;
  unstable: string;
  alpha: number;
}

function readColors(): Colors {
  const style = getComputedStyle(document.documentElement);
  const token = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    orbit: token('--manifold-orbit', '#1a1c21'),
    stable: token('--manifold-stable', '#0e6b6f'),
    unstable: token('--manifold-unstable', '#b4541f'),
    alpha: Number.parseFloat(style.getPropertyValue('--backdrop-alpha')) || 0.4,
  };
}

// a line in canvas pixels, thinned to the points that keep it within TOLERANCE px of the full line, with the
// flight time of each kept point
interface Path {
  kind: Kind;
  px: Float32Array;
  times: Float32Array;
  T: number;
}

const TOLERANCE = 0.25;

function project(line: Line, place: Place): Path {
  const n = line.times.length;
  const xs = new Float32Array(n);
  const ys = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    xs[i] = place.x + (line.pts[2 * i] - place.at[0]) * place.scale;
    ys[i] = place.y - (line.pts[2 * i + 1] - place.at[1]) * place.scale;
  }
  // Douglas-Peucker, with a stack in place of recursion
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const stack = [0, n - 1];
  while (stack.length) {
    const b = stack.pop() as number;
    const a = stack.pop() as number;
    const dx = xs[b] - xs[a];
    const dy = ys[b] - ys[a];
    const length = Math.hypot(dx, dy) || 1;
    let worst = 0;
    let at = -1;
    for (let i = a + 1; i < b; i += 1) {
      const d = Math.abs((xs[i] - xs[a]) * dy - (ys[i] - ys[a]) * dx) / length;
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (worst > TOLERANCE) {
      keep[at] = 1;
      stack.push(a, at, at, b);
    }
  }
  let count = 0;
  for (let i = 0; i < n; i += 1) count += keep[i];
  const px = new Float32Array(2 * count);
  const times = new Float32Array(count);
  for (let i = 0, k = 0; i < n; i += 1) {
    if (!keep[i]) continue;
    px[2 * k] = xs[i];
    px[2 * k + 1] = ys[i];
    times[k] = line.times[i];
    k += 1;
  }
  return { kind: line.kind, px, times, T: line.T };
}

interface View {
  width: number;
  height: number;
  dpr: number;
  paths: Path[];
  bodies: [number, number][];
  // the time on the clock of the longest line, at which the trace is complete
  end: number;
}

function measure(canvas: HTMLCanvasElement, lines: Line[]): View {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const where = place(width, height);
  const paths = lines.map((line) => project(line, where));
  const body = (x: number): [number, number] => [where.x + (x - where.at[0]) * where.scale, where.y + where.at[1] * where.scale];
  return {
    width,
    height,
    dpr: Math.min(window.devicePixelRatio || 1, DENSITIES[DENSITIES.length - 1]),
    paths,
    bodies: [body(-MU), body(1 - MU)],
    end: Math.max(...paths.map((path) => path.T)),
  };
}

// strokes the path up to the time t, ending between two kept points where t falls between them
function stroke(ctx: CanvasRenderingContext2D, path: Path, t: number) {
  const { px, times } = path;
  ctx.beginPath();
  ctx.moveTo(px[0], px[1]);
  for (let i = 1; i < times.length; i += 1) {
    if (times[i] <= t) {
      ctx.lineTo(px[2 * i], px[2 * i + 1]);
      continue;
    }
    const f = (t - times[i - 1]) / (times[i] - times[i - 1]);
    if (f > 0) ctx.lineTo(px[2 * i - 2] + f * (px[2 * i] - px[2 * i - 2]), px[2 * i - 1] + f * (px[2 * i + 1] - px[2 * i - 1]));
    break;
  }
  ctx.stroke();
}

function draw(ctx: CanvasRenderingContext2D, view: View, colors: Colors, t: number, pictures: (HTMLImageElement | null)[]) {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.width, view.height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // the flights first, each its own stroke so that where they crowd they add up, then the orbits over them
  ctx.lineWidth = 0.75;
  for (const path of view.paths) {
    if (path.kind === 'orbit') continue;
    ctx.strokeStyle = path.kind === 'stable' ? colors.stable : colors.unstable;
    ctx.globalAlpha = colors.alpha * FLIGHT;
    stroke(ctx, path, t);
  }
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = colors.orbit;
  ctx.globalAlpha = Math.min(1, colors.alpha * 1.4);
  for (const path of view.paths) if (path.kind === 'orbit') stroke(ctx, path, t);

  // the Earth and the Moon, as pictures, or as dots in the colour of the orbit
  ctx.fillStyle = colors.orbit;
  ctx.imageSmoothingQuality = 'high';
  BODIES.forEach(({ size, dot }, i) => {
    const [x, y] = view.bodies[i];
    const image = pictures[i];
    if (image) {
      // in device pixels, on whole ones, at the size the picture is stored at (unless the density is fractional)
      const px = Math.round(size * view.dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = Math.min(1, colors.alpha * 2);
      ctx.drawImage(image, Math.round(x * view.dpr - px / 2), Math.round(y * view.dpr - px / 2), px, px);
    } else {
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      ctx.globalAlpha = Math.min(1, colors.alpha * 1.4);
      ctx.beginPath();
      ctx.arc(x, y, dot, 0, 2 * Math.PI);
      ctx.fill();
    }
  });
  ctx.globalAlpha = 1;
}

function remembered(): boolean {
  try {
    return sessionStorage.getItem(TRACED) !== null;
  } catch {
    return false;
  }
}

// a reload of the page (not a link within the site, nor the back button)
function reloaded(): boolean {
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  return entry?.type === 'reload';
}

function remember() {
  try {
    sessionStorage.setItem(TRACED, '1');
  } catch {
    // storage may be blocked; the next page then traces again
  }
}

export function startBackdrop(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const traced = reduced.matches || (remembered() && !reloaded());
  let drawing: Line[] = [];
  let view: View | null = null;
  let colors = readColors();
  // the clock of the trace in seconds, Infinity once it is complete
  let clock = traced ? Infinity : 0;
  let frame = 0;
  // the pictures of the bodies by path, once loaded, and the paths asked for
  const loaded = new Map<string, HTMLImageElement>();
  const asked = new Set<string>();
  const pictures = (dpr: number) => BODIES.map(({ name, size }) => loaded.get(picture(name, size * densityOf(dpr))) ?? null);

  const time = () => (view ? view.end * ease(Math.min(1, clock / TRACE)) : 0);
  const render = () => view && draw(ctx, view, colors, clock === Infinity ? Infinity : time(), pictures(view.dpr));

  // loads the pictures for a screen of `dpr`; without its picture, a body stays a dot
  const load = (dpr: number) => {
    for (const { name, size } of BODIES) {
      const src = picture(name, size * densityOf(dpr));
      if (asked.has(src)) continue;
      asked.add(src);
      const image = new Image();
      image.src = src;
      image.decode().then(
        () => {
          loaded.set(src, image);
          render();
        },
        () => {},
      );
    }
  };

  const resize = () => {
    if (!drawing.length) return;
    view = measure(canvas, drawing);
    canvas.width = Math.round(view.width * view.dpr);
    canvas.height = Math.round(view.height * view.dpr);
    load(view.dpr);
    render();
  };

  let last = 0;
  const tick = (now: number) => {
    clock += Math.min(0.1, (now - last) / 1000);
    last = now;
    if (clock >= TRACE) clock = Infinity;
    render();
    frame = clock === Infinity ? 0 : requestAnimationFrame(tick);
  };

  const play = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    if (clock === Infinity || document.hidden || !view) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const start = () => {
    drawing = compute();
    resize();
    if (!traced) remember();
    play();
  };

  new ResizeObserver(resize).observe(canvas);
  document.addEventListener('visibilitychange', play);
  const recolor = () => {
    colors = readColors();
    render();
  };
  document.addEventListener('themechange', recolor);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolor);
  reduced.addEventListener('change', () => {
    if (reduced.matches) clock = Infinity;
    render();
  });

  // the drawing takes some tens of milliseconds to compute, after the page has painted
  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 600 });
  else setTimeout(start, 50);
}

// fast at first, slow toward the end, as the flights run out
function ease(x: number): number {
  return 1 - (1 - x) ** 3;
}
