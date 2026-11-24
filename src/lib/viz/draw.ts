// drawing helpers shared by the animations of the research page: the theme's colours, a view that maps data
// coordinates into a box of the canvas with equal scales, and polylines drawn in full or up to a fraction

export interface Palette {
  text: string;
  subtle: string;
  muted: string;
  line: string;
  bg: string;
  accent: string;
  highlight: string;
  initial: string;
  target: string;
  earth: string;
  moon: string;
  font: string;
}

export function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    text: v('--color-text', '#1a1c21'),
    subtle: v('--color-subtle', '#4a4e57'),
    muted: v('--color-muted', '#6e727c'),
    line: v('--color-line', '#e0ddd5'),
    bg: v('--color-bg', '#fbfaf7'),
    accent: v('--color-accent', '#2747c4'),
    highlight: v('--viz-highlight', '#d6453d'),
    initial: v('--viz-initial', '#d9822b'),
    target: v('--viz-target', '#2f8fc7'),
    earth: v('--viz-earth', '#3a74c9'),
    moon: v('--viz-moon', '#8e949c'),
    font: getComputedStyle(document.body).fontFamily,
  };
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface View {
  // pixel coordinates of a data point, y up in the data and down on the canvas
  px(x: number): number;
  py(y: number): number;
  scale: number;
}

// fits the data rectangle [x0, x1] x [y0, y1] into the box with equal scales on both axes, centred
export function fit(box: Box, [x0, x1]: [number, number], [y0, y1]: [number, number], pad = 0): View {
  const w = box.w - 2 * pad;
  const h = box.h - 2 * pad;
  const scale = Math.min(w / (x1 - x0), h / (y1 - y0));
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  return { px: (x) => cx + (x - mx) * scale, py: (y) => cy - (y - my) * scale, scale };
}

// the bounds of flattened 2D points, [x0, x1], [y0, y1]
export function bounds(...sets: Float32Array[]): [[number, number], [number, number]] {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const p of sets) {
    for (let i = 0; i < p.length; i += 2) {
      x0 = Math.min(x0, p[i]);
      x1 = Math.max(x1, p[i]);
      y0 = Math.min(y0, p[i + 1]);
      y1 = Math.max(y1, p[i + 1]);
    }
  }
  return [
    [x0, x1],
    [y0, y1],
  ];
}

// a polyline of flattened 2D points from point `from` up to the fraction `upto` of its points (1 draws it all), the
// last segment cut where the fraction falls; returns the position of its end
export function polyline(
  ctx: CanvasRenderingContext2D,
  p: ArrayLike<number>,
  view: View,
  upto = 1,
  start = 0,
  count = p.length / 2,
): [number, number] {
  const n = count;
  const last = Math.max(0, Math.min(n - 1, upto * (n - 1)));
  const whole = Math.floor(last);
  ctx.beginPath();
  ctx.moveTo(view.px(p[2 * start]), view.py(p[2 * start + 1]));
  for (let i = 1; i <= whole; i += 1) ctx.lineTo(view.px(p[2 * (start + i)]), view.py(p[2 * (start + i) + 1]));
  let x = p[2 * (start + whole)];
  let y = p[2 * (start + whole) + 1];
  const f = last - whole;
  if (f > 0 && whole + 1 < n) {
    x += (p[2 * (start + whole + 1)] - x) * f;
    y += (p[2 * (start + whole + 1) + 1] - y) * f;
    ctx.lineTo(view.px(x), view.py(y));
  }
  ctx.stroke();
  return [x, y];
}

export function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, ring?: string) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fillStyle = fill;
  ctx.fill();
  if (ring) {
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = ring;
    ctx.stroke();
  }
}

export function label(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  palette: Palette,
  { size = 12, color = palette.subtle, align = 'left', baseline = 'alphabetic', weight = 400 } = {} as {
    size?: number;
    color?: string;
    align?: CanvasTextAlign;
    baseline?: CanvasTextBaseline;
    weight?: number;
  },
) {
  ctx.font = `${weight} ${size}px ${palette.font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(text, x, y);
}

// smoothstep easing from 0 to 1
export const ease = (u: number) => {
  const t = Math.max(0, Math.min(1, u));
  return t * t * (3 - 2 * t);
};

export const clamp01 = (u: number) => Math.max(0, Math.min(1, u));
