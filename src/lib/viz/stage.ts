// plays an animation of the research page in its <figure data-viz>: the figure loads its data when it first comes
// into view, plays while it is in view and pauses out of it, loops, and has a button to pause and play. a visitor who
// prefers reduced motion sees the animation's still frame until they press play. the canvas follows the width of the
// figure (the animation picks its height, e.g. two panels side by side or stacked) and the theme
import { readPalette, type Palette } from './draw';

export interface Animation {
  // the length of one loop in seconds, and the time whose frame stands for the whole as a still
  duration: number;
  still: number;
  height(width: number): number;
  draw(ctx: CanvasRenderingContext2D, t: number, width: number, height: number, palette: Palette): void;
}

export function mountViz(figure: HTMLElement, load: () => Promise<Animation>) {
  const canvas = figure.querySelector('canvas');
  const button = figure.querySelector<HTMLButtonElement>('.viz-toggle');
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  let animation: Animation | null = null;
  let palette = readPalette();
  let playing = !reduced.matches;
  let visible = false;
  let t = 0;
  let last = 0;
  let frame = 0;
  let width = 0;
  let height = 0;

  const paint = () => {
    if (!animation) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    animation.draw(ctx, playing || t > 0 ? t : animation.still, width, height, palette);
  };

  const resize = () => {
    if (!animation) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = figure.clientWidth;
    height = Math.round(animation.height(width));
    canvas.style.height = `${height}px`;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    paint();
  };

  const tick = (now: number) => {
    if (!animation) return;
    // a slow device keeps the animation's pace; only a gap of over half a second (which the pauses for a hidden tab
    // and a figure out of view already avoid) is cut short
    t = (t + Math.min(0.5, (now - last) / 1000)) % animation.duration;
    last = now;
    paint();
    frame = requestAnimationFrame(tick);
  };

  const update = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    figure.dataset.state = playing ? 'playing' : 'paused';
    if (button) button.setAttribute('aria-label', playing ? 'Pause the animation' : 'Play the animation');
    if (playing && visible && animation && !document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    } else paint();
  };

  button?.addEventListener('click', () => {
    playing = !playing;
    update();
  });

  let started = false;
  const start = async () => {
    started = true;
    figure.dataset.state = 'loading';
    try {
      animation = await load();
    } catch (error) {
      figure.dataset.state = 'error';
      console.error(error);
      return;
    }
    new ResizeObserver(resize).observe(figure);
    resize();
    update();
  };

  new IntersectionObserver(
    (entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      if (visible && !started) void start();
      else update();
    },
    { rootMargin: '200px 0px' },
  ).observe(figure);

  const recolor = () => {
    palette = readPalette();
    paint();
  };
  document.addEventListener('themechange', recolor);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolor);
  document.addEventListener('visibilitychange', update);
}
