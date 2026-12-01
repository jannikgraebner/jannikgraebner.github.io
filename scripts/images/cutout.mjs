// cuts a moon out of a NASA frame on black, as a square picture with a transparent background, for bodies.mjs to
// scale down: scripts/images/sources/<name>.png, SIZE px, the moon's disc filling it. the frame's limb gives the disc
// (a circle fitted to where the picture turns bright within a few pixels), and what is dark within it, the night side
// or the thin haze over the limb, fades out, so that the moon reads on the light page as on the dark one.
//   node scripts/images/cutout.mjs <name> <frame> [left|right]     (left or right: that half of a frame with two views)
// the sources of the pictures in use (credits in LICENSE):
//   europa  PIA00502.jpg, left   "Natural and False Color Views of Europa", Galileo, NASA/JPL/DLR
//   titan   PIA14602.jpg         "Hazy Orange Orb", Cassini, NASA/JPL-Caltech/Space Science Institute
// both from https://science.nasa.gov/photojournal/ (the JPEG download of the image's page)
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const SIZE = 512;
// the picture is a little wider than the fitted disc, for the haze over a limb
const ROOM = 1.02;
// the brightness (the largest of red, green, and blue, of 255) from which a pixel starts to show, and from which it
// shows fully
const DARK = 14;
const LIT = 70;

const [name, frame, half] = process.argv.slice(2);
if (!name || !frame || (half && half !== 'left' && half !== 'right')) {
  throw new Error('usage: node scripts/images/cutout.mjs <name> <frame> [left|right]');
}

let image = sharp(frame).removeAlpha();
if (half) {
  const { width, height } = await image.metadata();
  const w = Math.floor(width / 2);
  image = image.extract({ left: half === 'left' ? 0 : width - w, top: 0, width: w, height });
}
const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
const { width: w, height: h } = info;
const brightness = (x, y) => {
  const k = 3 * (y * w + x);
  return Math.max(data[k], data[k + 1], data[k + 2]);
};

// the limb: the first bright pixel of a column from the top or the bottom, and of a row from either side, where the
// dark turns bright within a few pixels (the soft edge of a night side is left out)
const edge = (at, n) => {
  for (let i = 0; i < n - 12; i++) {
    if (at(i) > 40) return at(i + 10) > 90 && (i < 3 || at(i - 3) < 25) ? i : -1;
  }
  return -1;
};
const limb = [];
for (let x = 0; x < w; x += 2) {
  const top = edge((i) => brightness(x, i), h);
  if (top >= 0) limb.push([x, top]);
  const bottom = edge((i) => brightness(x, h - 1 - i), h);
  if (bottom >= 0) limb.push([x, h - 1 - bottom]);
}
for (let y = 0; y < h; y += 2) {
  const left = edge((i) => brightness(i, y), w);
  if (left >= 0) limb.push([left, y]);
  const right = edge((i) => brightness(w - 1 - i, y), w);
  if (right >= 0) limb.push([w - 1 - right, y]);
}
if (limb.length < 30) throw new Error(`cutout: only ${limb.length} points of a limb in ${frame}`);

// the circle through them by least squares (x² + y² = a x + b y + c), fitted three times, each time without the points
// furthest from the last circle
function circle(points) {
  const m = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
  for (const [x, y] of points) {
    const row = [x, y, 1];
    const z = x * x + y * y;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) m[i][j] += row[i] * row[j];
      m[i][3] += row[i] * z;
    }
  }
  for (let i = 0; i < 3; i++) {
    let pivot = i;
    for (let r = i + 1; r < 3; r++) if (Math.abs(m[r][i]) > Math.abs(m[pivot][i])) pivot = r;
    [m[i], m[pivot]] = [m[pivot], m[i]];
    for (let r = 0; r < 3; r++) {
      if (r === i) continue;
      const f = m[r][i] / m[i][i];
      for (let c = i; c < 4; c++) m[r][c] -= f * m[i][c];
    }
  }
  const [a, b, c] = m.map((row, i) => row[3] / row[i]);
  return { cx: a / 2, cy: b / 2, r: Math.sqrt(c + (a * a + b * b) / 4) };
}
let points = limb;
let disc = circle(points);
let off = [];
for (let pass = 0; pass < 3; pass++) {
  disc = circle(points);
  off = points.map(([x, y]) => Math.abs(Math.hypot(x - disc.cx, y - disc.cy) - disc.r));
  const sorted = [...off].sort((p, q) => p - q);
  const keep = Math.max(1.5, sorted[Math.floor(0.85 * sorted.length)]);
  if (pass < 2) points = points.filter((_, i) => off[i] <= keep);
}
const worst = Math.max(...off);
if (worst > 0.01 * disc.r) throw new Error(`cutout: the limb of ${frame} is up to ${worst.toFixed(1)} px off a circle`);

// the picture: each of its pixels is the mean of 3 x 3 points of the frame, weighted by how much each shows
const SAMPLES = 3;
const pixels = Buffer.alloc(SIZE * SIZE * 4);
const perPixel = (2 * disc.r * ROOM) / SIZE;
for (let j = 0; j < SIZE; j++) {
  for (let i = 0; i < SIZE; i++) {
    const sum = [0, 0, 0, 0];
    for (let sj = 0; sj < SAMPLES; sj++) {
      for (let si = 0; si < SAMPLES; si++) {
        const x = disc.cx + (i + (si + 0.5) / SAMPLES - SIZE / 2) * perPixel;
        const y = disc.cy + (j + (sj + 0.5) / SAMPLES - SIZE / 2) * perPixel;
        const [xi, yi] = [Math.round(x), Math.round(y)];
        if (xi < 0 || yi < 0 || xi >= w || yi >= h || Math.hypot(x - disc.cx, y - disc.cy) > disc.r * ROOM) continue;
        const k = 3 * (yi * w + xi);
        const t = Math.min(1, Math.max(0, (brightness(xi, yi) - DARK) / (LIT - DARK)));
        const shows = t * t * (3 - 2 * t);
        for (let c = 0; c < 3; c++) sum[c] += data[k + c] * shows;
        sum[3] += shows;
      }
    }
    const k = 4 * (j * SIZE + i);
    for (let c = 0; c < 3; c++) pixels[k + c] = sum[3] > 0 ? Math.round(sum[c] / sum[3]) : 0;
    pixels[k + 3] = Math.round((255 * sum[3]) / (SAMPLES * SAMPLES));
  }
}

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), 'sources');
await mkdir(out, { recursive: true });
const file = path.join(out, `${name}.png`);
await sharp(pixels, { raw: { width: SIZE, height: SIZE, channels: 4 } }).png({ compressionLevel: 9 }).toFile(file);
console.log(
  `${file}: the disc at (${disc.cx.toFixed(1)}, ${disc.cy.toFixed(1)}), radius ${disc.r.toFixed(1)} px, ` +
    `from ${points.length} points of the limb, none more than ${worst.toFixed(1)} px off`,
);
