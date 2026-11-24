// draws the low-thrust spirals of src/lib/spirals.ts on the canvas behind the page. the central body sits
// to the upper right, the trails fade with age, and a short plume marks each craft while it thrusts.
// the colours and the strength come from the theme's CSS tokens (--color-accent, --color-muted,
// --backdrop-alpha) and follow a change of theme. a visitor who prefers reduced motion sees one still
// frame, and the drawing pauses while the tab is hidden
import { R_EXTENT, advanceScene, createScene, fadeOf, seeded, type Craft, type Scene } from './spirals';

// simulation time per second of wall time: the innermost orbits take about five seconds
const SPEED = 1.5;
// the trails are drawn in this many steps of opacity, one path per step
const LEVELS = 8;

interface View {
  width: number;
  height: number;
  dpr: number;
  cx: number;
  cy: number;
  scale: number;
  // a factor on the theme's --backdrop-alpha, lower where the drawing runs behind the text
  strength: number;
}

interface Colors {
  accent: string;
  muted: string;
  alpha: number;
}

function readColors(): Colors {
  const style = getComputedStyle(document.documentElement);
  return {
    accent: style.getPropertyValue('--color-accent').trim() || '#2747c4',
    muted: style.getPropertyValue('--color-muted').trim() || '#6e727c',
    alpha: Number.parseFloat(style.getPropertyValue('--backdrop-alpha')) || 0.4,
  };
}

// the width of the text column with its padding, --measure and --pad-x of src/styles/global.css
const COLUMN = 44 * 16 + 2 * 24;

// where the right margin beside the text column is wide enough, the system sits in it, below the
// portrait. otherwise it sits low in the bottom right corner, smaller and fainter, behind the text and
// away from the header and the portrait
function measure(canvas: HTMLCanvasElement): View {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const margin = (width - Math.min(width, COLUMN)) / 2;
  const roomy = margin > 260;
  const radius = roomy ? Math.min(margin * 0.9, height * 0.42, 380) : Math.min(width * 0.45, height * 0.3, 220);
  return {
    width,
    height,
    dpr,
    cx: roomy ? width - margin / 2 : width * 0.85,
    cy: height * (roomy ? 0.55 : 0.75),
    scale: radius / R_EXTENT,
    strength: roomy ? 1 : 0.7,
  };
}

function drawCraft(ctx: CanvasRenderingContext2D, craft: Craft, view: View, colors: Colors) {
  const px = (x: number) => view.cx + x * view.scale;
  const py = (y: number) => view.cy - y * view.scale;
  const points = craft.phase === 'gone' ? craft.trail : [...craft.trail, { x: craft.x, y: craft.y, swept: craft.swept }];

  // the trail, split where its opacity steps down, with older points fainter
  let level = -1;
  for (let i = 1; i < points.length; i += 1) {
    const next = Math.ceil((1 - fadeOf(craft, points[i])) ** 1.3 * LEVELS);
    if (next !== level) {
      if (level > 0) ctx.stroke();
      level = next;
      ctx.globalAlpha = (colors.alpha * level) / LEVELS;
      ctx.beginPath();
      ctx.moveTo(px(points[i - 1].x), py(points[i - 1].y));
    }
    ctx.lineTo(px(points[i].x), py(points[i].y));
  }
  if (level > 0) ctx.stroke();

  if (craft.phase === 'gone') return;
  const x = px(craft.x);
  const y = py(craft.y);
  if (craft.phase === 'thrust') {
    // the plume points away from the thrust: backwards while raising, forwards while lowering
    const speed = Math.hypot(craft.vx, craft.vy);
    const sign = craft.raise ? -1 : 1;
    const dx = (sign * craft.vx) / speed;
    const dy = (-sign * craft.vy) / speed;
    // three short pieces, each fainter than the last (a gradient to transparent can darken on the way)
    ctx.save();
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'butt';
    for (let k = 0; k < 3; k += 1) {
      ctx.globalAlpha = Math.min(1, colors.alpha * 1.4 * (1 - k / 3));
      ctx.beginPath();
      ctx.moveTo(x + dx * 4.5 * k, y + dy * 4.5 * k);
      ctx.lineTo(x + dx * 4.5 * (k + 1), y + dy * 4.5 * (k + 1));
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.globalAlpha = Math.min(1, colors.alpha * 1.8);
  ctx.fillStyle = colors.accent;
  ctx.beginPath();
  ctx.arc(x, y, 2.4, 0, 2 * Math.PI);
  ctx.fill();
}

function draw(ctx: CanvasRenderingContext2D, scene: Scene, view: View, theme: Colors) {
  const colors = { ...theme, alpha: theme.alpha * view.strength };
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.width, view.height);

  ctx.globalAlpha = Math.min(1, colors.alpha * 1.5);
  ctx.fillStyle = colors.muted;
  ctx.beginPath();
  ctx.arc(view.cx, view.cy, 4, 0, 2 * Math.PI);
  ctx.fill();

  ctx.lineWidth = 1.25;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = colors.accent;
  for (const craft of scene.crafts) drawCraft(ctx, craft, view, colors);
  ctx.globalAlpha = 1;
}

export function startBackdrop(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  let view = measure(canvas);
  let colors = readColors();
  // a still frame is the same for every visit, the animation starts somewhere new each time
  const scene = createScene(view.width < 640 ? 2 : 3, reduced.matches ? seeded(3) : Math.random);
  let frame = 0;
  let last = 0;

  const resize = () => {
    view = measure(canvas);
    canvas.width = Math.round(view.width * view.dpr);
    canvas.height = Math.round(view.height * view.dpr);
    draw(ctx, scene, view, colors);
  };

  const tick = (now: number) => {
    // a long gap (a background tab, a slow frame) moves the scene on by at most a tenth of a second
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    advanceScene(scene, dt * SPEED);
    draw(ctx, scene, view, colors);
    frame = requestAnimationFrame(tick);
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const start = () => {
    stop();
    if (reduced.matches || document.hidden) {
      draw(ctx, scene, view, colors);
      return;
    }
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const recolor = () => {
    colors = readColors();
    draw(ctx, scene, view, colors);
  };

  new ResizeObserver(resize).observe(canvas);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  document.addEventListener('themechange', recolor);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolor);
  reduced.addEventListener('change', start);

  resize();
  start();
}
