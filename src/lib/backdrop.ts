// draws invariant manifolds of the Earth-Moon system (src/lib/manifolds/) on the canvas behind the page: the
// Lyapunov orbits as thin lines in the text colour, the flights on their unstable manifolds in a warm tone,
// those on their stable manifolds in the accent. the drawing is computed once the page is idle, traced over a
// few seconds on the first page of a visit, and still on every page after; a visitor who prefers reduced
// motion sees it still from the start. the colours and the strength come from the theme's CSS tokens
// (--manifold-*, --backdrop-alpha) and follow a change of theme
import { MU } from './manifolds/cr3bp.ts';
import { ribbon, tubes, type Kind, type Line } from './manifolds/drawings.ts';

type Name = 'tubes' | 'ribbon';

// seconds of the trace, and the key under which a visit remembers that it has seen it
const TRACE = 7;
const TRACED = 'backdrop-traced';

// the width of the text column with its padding, --measure and --pad-x of src/styles/global.css
const COLUMN = 44 * 16 + 2 * 24;

// where a drawing sits: the point `at` of the rotating frame is put at the pixel (x, y), at `scale` px per
// unit
interface Place {
  at: [number, number];
  x: number;
  y: number;
  scale: number;
}

interface Drawing {
  lines(): Line[];
  place(width: number, height: number): Place;
  // the opacity of a flight, relative to that of an orbit
  flight: number;
}

const DRAWINGS: Record<Name, Drawing> = {
  // the tubes of an L1 and an L2 Lyapunov orbit (the closing slide of the slides template). the Earth sits
  // behind the middle of the text column and the Moon with the two orbits in the right margin
  tubes: {
    lines: () => [...tubes(1, 0.0313, 14, 2.2), ...tubes(2, 0.0408, 14, 2.2)],
    place(width, height) {
      const column = Math.min(width, COLUMN);
      const margin = (width - column) / 2;
      const moon = margin > 120 ? column / 2 + 0.5 * margin : 0.36 * width;
      return { at: [0, 0], x: width / 2, y: height / 2, scale: moon / (1 - MU) };
    },
    flight: 0.5,
  },
  // the tube of an L1 Lyapunov orbit toward the Earth, flown once around it (the section slides)
  ribbon: {
    lines: () => ribbon(0.016, 120, 3),
    // the ring (about 0.8 in radius around x = 0.05) frames the text column: centred on the page, it runs
    // through both margins, with the L1 orbit in the right one
    place(width, height) {
      const column = Math.min(width, COLUMN);
      const margin = (width - column) / 2;
      const radius = margin > 120 ? column / 2 + 0.55 * margin : 0.42 * width;
      return { at: [0.05, 0], x: width / 2, y: height / 2, scale: radius / 0.8 };
    },
    flight: 0.16,
  },
};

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
    stable: token('--manifold-stable', '#2747c4'),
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

function measure(canvas: HTMLCanvasElement, drawing: Drawing, lines: Line[]): View {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const place = drawing.place(width, height);
  const paths = lines.map((line) => project(line, place));
  const body = (x: number): [number, number] => [place.x + (x - place.at[0]) * place.scale, place.y + place.at[1] * place.scale];
  return {
    width,
    height,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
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

function draw(ctx: CanvasRenderingContext2D, view: View, drawing: Drawing, colors: Colors, t: number) {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.width, view.height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // the flights first, each its own stroke so that where they crowd they add up, then the orbits over them
  ctx.lineWidth = 0.75;
  for (const path of view.paths) {
    if (path.kind === 'orbit') continue;
    ctx.strokeStyle = path.kind === 'stable' ? colors.stable : colors.unstable;
    ctx.globalAlpha = colors.alpha * drawing.flight;
    stroke(ctx, path, t);
  }
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = colors.orbit;
  ctx.globalAlpha = Math.min(1, colors.alpha * 1.4);
  for (const path of view.paths) if (path.kind === 'orbit') stroke(ctx, path, t);

  // the Earth and the Moon
  ctx.fillStyle = colors.orbit;
  for (const [[x, y], r] of [
    [view.bodies[0], 3],
    [view.bodies[1], 1.6],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function remembered(): boolean {
  try {
    return sessionStorage.getItem(TRACED) !== null;
  } catch {
    return false;
  }
}

function remember() {
  try {
    sessionStorage.setItem(TRACED, '1');
  } catch {
    // storage may be blocked; the next page then traces again
  }
}

export function startBackdrop(canvas: HTMLCanvasElement, name: Name = 'tubes') {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const drawing = DRAWINGS[name];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const traced = remembered() || reduced.matches;
  let lines: Line[] = [];
  let view: View | null = null;
  let colors = readColors();
  // the clock of the trace in seconds, Infinity once it is complete
  let clock = traced ? Infinity : 0;
  let frame = 0;

  const time = () => (view ? view.end * ease(Math.min(1, clock / TRACE)) : 0);
  const render = () => view && draw(ctx, view, drawing, colors, clock === Infinity ? Infinity : time());

  const resize = () => {
    if (!lines.length) return;
    view = measure(canvas, drawing, lines);
    canvas.width = Math.round(view.width * view.dpr);
    canvas.height = Math.round(view.height * view.dpr);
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
    lines = drawing.lines();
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
