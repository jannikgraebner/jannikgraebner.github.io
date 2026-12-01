// makes the portrait of the home page out of an edited picture: the person in front of a flat circle, the hair above
// it, on a transparent background. it finds the circle (its colour is the most common one in the picture, and its
// edge is fitted where it is that colour), takes the circle out, including its share of the pixels at the person's
// edge, and writes the person alone to src/assets/portrait-cutout.webp (640 px wide) and the circle, in pixels of
// that image, to src/assets/portrait-cutout.json. the page draws the circle again behind the person, in its own
// colour (--portrait-circle in src/styles/global.css). run with the edited picture:
//   node scripts/images/portrait.mjs <picture>
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const WIDTH = 640;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const input = process.argv[2];
if (!input) throw new Error('usage: node scripts/images/portrait.mjs <picture>');

const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width;
const H = info.height;
const N = W * H;

// the circle's colour: the most common opaque colour
const counts = new Map();
for (let p = 0; p < N; p++) {
  if (data[p * 4 + 3] < 255) continue;
  const key = (data[p * 4] << 16) | (data[p * 4 + 1] << 8) | data[p * 4 + 2];
  counts.set(key, (counts.get(key) ?? 0) + 1);
}
const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
const T = [(top >> 16) & 255, (top >> 8) & 255, top & 255];
const dist = (i) => Math.hypot(data[i] - T[0], data[i + 1] - T[1], data[i + 2] - T[2]);
const isCircle = (x, y) => x >= 0 && y >= 0 && x < W && y < H && data[(y * W + x) * 4 + 3] > 250 && dist((y * W + x) * 4) < 6;

// the circle's edge: the first and last opaque pixel of rows and columns, where the circle is visible there
const points = [];
for (let y = 0; y < H; y += 2) {
  let first = -1;
  let last = -1;
  for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 128) ((first = first < 0 ? x : first), (last = x));
  if (first >= 0 && isCircle(first + 2, y)) points.push([first, y]);
  if (last >= 0 && isCircle(last - 2, y)) points.push([last, y]);
}
for (let x = 0; x < W; x += 2) {
  let first = -1;
  let last = -1;
  for (let y = 0; y < H; y++) if (data[(y * W + x) * 4 + 3] > 128) ((first = first < 0 ? y : first), (last = y));
  if (first >= 0 && isCircle(x, first + 2)) points.push([x, first]);
  if (last >= 0 && isCircle(x, last - 2)) points.push([x, last]);
}
const { cx, cy, r } = fitCircle(points);
const residual = Math.max(...points.map(([x, y]) => Math.abs(Math.hypot(x - cx, y - cy) - r)));
if (residual > 3) throw new Error(`portrait: the circle does not fit its edge (off by up to ${residual.toFixed(1)} px)`);

// the background: what is reachable from the border through transparent pixels or ones near the circle's colour
const background = new Uint8Array(N);
const near = (p) => data[p * 4 + 3] < 250 || dist(p * 4) < 70;
const stack = [];
for (let x = 0; x < W; x++) stack.push(x, (H - 1) * W + x);
for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1);
while (stack.length) {
  const p = stack.pop();
  if (background[p] || !near(p)) continue;
  background[p] = 1;
  const x = p % W;
  if (x > 0) stack.push(p - 1);
  if (x < W - 1) stack.push(p + 1);
  if (p >= W) stack.push(p - W);
  if (p < N - W) stack.push(p + W);
}

// the person's edge: pixels within BAND px of the background
const BAND = 3;
const depth = new Uint8Array(N).fill(255);
let frontier = [];
for (let p = 0; p < N; p++) if (background[p]) (depth[p] = 0), frontier.push(p);
for (let d = 1; d <= BAND && frontier.length; d++) {
  const next = [];
  for (const p of frontier) {
    const x = p % W;
    for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) {
      if (q < 0 || q >= N || depth[q] !== 255) continue;
      depth[q] = d;
      next.push(q);
    }
  }
  frontier = next;
}

// over the circle, a pixel of the edge is a mix a F + (1 - a) T of the person's colour F nearby and the circle's T:
// a comes from projecting it onto the line from T to F, and T is taken out of its colour
const source = Uint8Array.from(data);
const R = 5;
for (let p = 0; p < N; p++) {
  const x = p % W;
  const y = (p - x) / W;
  if (depth[p] > BAND || Math.hypot(x - cx, y - cy) >= r + 2) continue;
  const i = p * 4;
  if (depth[p] === 0 && dist(i) < 40 && Math.hypot(x - cx, y - cy) >= r - 0.5) {
    data[i + 3] = 0;
    continue;
  }
  let n = 0;
  const F = [0, 0, 0];
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      const xx = x + dx;
      const yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      const q = yy * W + xx;
      if (depth[q] !== 255 || source[q * 4 + 3] < 250) continue;
      for (let c = 0; c < 3; c++) F[c] += source[q * 4 + c];
      n++;
    }
  }
  let a;
  if (n > 0) {
    const ft = F.map((v, c) => v / n - T[c]);
    const length2 = ft[0] ** 2 + ft[1] ** 2 + ft[2] ** 2;
    a = length2 < 400 ? 1 : ft.reduce((sum, v, c) => sum + (source[i + c] - T[c]) * v, 0) / length2;
  } else {
    a = (dist(i) - 10) / 60;
  }
  a = Math.min(1, Math.max(0, a));
  if (a < 0.03) {
    data[i + 3] = 0;
    continue;
  }
  for (let c = 0; c < 3; c++) data[i + c] = Math.round(Math.min(255, Math.max(0, (source[i + c] - (1 - a) * T[c]) / a)));
  data[i + 3] = Math.round(source[i + 3] * a);
}

const scale = WIDTH / W;
const height = Math.round(H * scale);
const image = path.join(root, 'src/assets/portrait-cutout.webp');
await sharp(data, { raw: { width: W, height: H, channels: 4 } })
  .resize(WIDTH, height, { kernel: 'lanczos3' })
  .webp({ quality: 90, alphaQuality: 100, smartSubsample: true, effort: 6 })
  .toFile(image);
const circle = { width: WIDTH, height, cx: round(cx * scale), cy: round(cy * scale), r: round(r * scale) };
await writeFile(path.join(root, 'src/assets/portrait-cutout.json'), `${JSON.stringify(circle, null, 2)}\n`);
console.log(`circle #${T.map((v) => v.toString(16).padStart(2, '0')).join('')}, fitted to ${points.length} points within ${residual.toFixed(2)} px`);
console.log(`wrote ${path.relative(root, image)} and src/assets/portrait-cutout.json`, circle);

function round(v) {
  return Math.round(v * 100) / 100;
}

// the circle x^2 + y^2 + D x + E y + F = 0 nearest the points (least squares)
function fitCircle(pts) {
  const A = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const b = [0, 0, 0];
  for (const [x, y] of pts) {
    const row = [x, y, 1];
    const z = -(x * x + y * y);
    for (let i = 0; i < 3; i++) {
      b[i] += row[i] * z;
      for (let j = 0; j < 3; j++) A[i][j] += row[i] * row[j];
    }
  }
  const det = (m) =>
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const solve = (k) => det(A.map((row, i) => row.map((v, j) => (j === k ? b[i] : v)))) / det(A);
  const [D, E, F] = [solve(0), solve(1), solve(2)];
  const x = -D / 2;
  const y = -E / 2;
  return { cx: x, cy: y, r: Math.sqrt(x * x + y * y - F) };
}
