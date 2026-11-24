// the reverse diffusion process of one sample of the GTO-to-halo problem (Graebner and Beeson, JAS 72, 62, 2025),
// after the scene of the talk deck: on the left the trajectory of the sample's initial costates in the synodic frame,
// from noise at n = 1000 down to n = 0, over the GTO spiral, the stable manifold, and the halo orbit; on the right
// the costates of 600 samples in PCA space at the same step, the one on the left in red. at the end the trajectory
// becomes the converged one, which reaches the manifold, and the manifold carries it to the halo
import { clamp01, dot, ease, fit, label, polyline, type Box, type Palette } from './draw';
import { loadPack } from './pack';
import type { Animation } from './stage';

// the timeline in seconds
const HOLD_NOISE = 0.8;
const REVERSE = 11.5;
const HOLD_GUESS = 0.8;
const CONVERGE = 0.6;
const ARRIVE = 1.8;
const HOLD_END = 3;
const FADE = 0.5;
const T_REVERSE = HOLD_NOISE;
const T_GUESS = T_REVERSE + REVERSE;
const T_CONVERGE = T_GUESS + HOLD_GUESS;
const T_ARRIVE = T_CONVERGE + CONVERGE;
const T_END = T_ARRIVE + ARRIVE;
const DURATION = T_END + HOLD_END + FADE;

// k = 1000 - n over the reverse process: as in the video, the first 300 steps take 45 percent of the time
function kAt(t: number): number {
  const u = clamp01((t - T_REVERSE) / REVERSE);
  return u < 0.45 ? (300 * u) / 0.45 : 300 + (700 * (u - 0.45)) / 0.55;
}

// the index i and fraction f with steps[i] <= k < steps[i + 1]
function locate(steps: Float32Array, k: number): [number, number] {
  let i = 0;
  while (i < steps.length - 2 && steps[i + 1] <= k) i += 1;
  const f = clamp01((k - steps[i]) / (steps[i + 1] - steps[i] || 1));
  return [i, f];
}

export async function reverseDiffusion(url: string): Promise<Animation> {
  const pack = await loadPack(url);
  const traj = pack.get('traj');
  const trajK = pack.get('traj_k');
  const [nTraj, nPts] = pack.shape('traj');
  const cloud = pack.get('cloud');
  const cloudK = pack.get('cloud_k');
  const [, nSamples] = pack.shape('cloud');
  const pick = pack.get('pick');
  const converged = pack.get('converged');
  const arrival = pack.get('arrival');
  const gto = pack.get('gto');
  const manifold = pack.get('manifold');
  const halo = pack.get('halo');
  const windowPts = pack.get('window');
  const mu: number = pack.meta.mu;
  const xs = [windowPts[0], windowPts[2], windowPts[4]];
  const ys = [windowPts[1], windowPts[3], windowPts[5]];
  const xRange: [number, number] = [Math.min(...xs), Math.max(...xs)];
  const yRange: [number, number] = [Math.min(...ys), Math.max(...ys)];
  const trajNow = new Float32Array(nPts * 2);
  const [bx, by, bz] = [2, 2, 1.5];

  const layout = (w: number, h: number): [Box, Box] =>
    w >= 640
      ? [
          { x: 0, y: 0, w: w / 2, h },
          { x: w / 2, y: 0, w: w / 2, h },
        ]
      : [
          { x: 0, y: 0, w, h: w * 0.86 },
          { x: 0, y: w * 0.86, w, h: h - w * 0.86 },
        ];

  function drawSynodic(ctx: CanvasRenderingContext2D, box: Box, t: number, k: number, fade: number, p: Palette) {
    const view = fit(box, xRange, yRange, 14);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = p.muted;
    ctx.lineWidth = 0.8;
    polyline(ctx, gto, view);
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = p.initial;
    ctx.setLineDash([4, 3]);
    polyline(ctx, manifold, view);
    ctx.setLineDash([]);
    const arrived = clamp01((t - T_ARRIVE) / ARRIVE);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = p.target;
    ctx.lineWidth = arrived >= 1 ? 2.2 : 1.4;
    polyline(ctx, halo, view);
    dot(ctx, view.px(-mu), view.py(0), 5, p.earth);
    dot(ctx, view.px(1 - mu), view.py(0), 3.5, p.moon);

    // the trajectory of the step, blended between the two kept steps around it
    const [i, f] = locate(trajK, k);
    const a = i * nPts * 2;
    const b = Math.min(i + 1, nTraj - 1) * nPts * 2;
    for (let j = 0; j < nPts * 2; j += 1) trajNow[j] = traj[a + j] + (traj[b + j] - traj[a + j]) * f;
    const c = ease((t - T_CONVERGE) / CONVERGE);
    ctx.strokeStyle = p.highlight;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = fade * (1 - c);
    let end = polyline(ctx, trajNow, view);
    if (c > 0) {
      ctx.globalAlpha = fade * c;
      end = polyline(ctx, converged, view);
    }
    if (arrived > 0) {
      ctx.globalAlpha = fade;
      ctx.lineWidth = 2;
      end = polyline(ctx, arrival, view, ease(arrived));
    }
    ctx.globalAlpha = fade;
    dot(ctx, view.px(end[0]), view.py(end[1]), 3.5, p.highlight, p.bg);
    ctx.globalAlpha = 1;

    const n = Math.round(1000 - k);
    const text = t < T_CONVERGE ? `n = ${n}` : arrived >= 1 ? 'Converged, on to the halo orbit' : 'Converged transfer';
    label(ctx, text, box.x + 14, box.y + 22, p, { size: 13, color: p.text, weight: 600 });
    label(ctx, t < T_CONVERGE ? (n === 1000 ? 'pure noise' : n === 0 ? 'denoised sample' : 'denoising') : 'synodic frame', box.x + 14, box.y + 40, p);
  }

  function drawPca(ctx: CanvasRenderingContext2D, box: Box, t: number, k: number, p: Palette) {
    // a turntable about PC3 that sways back and forth over the loop, seen from a little above
    const theta = -0.7 + 0.55 * Math.sin((2 * Math.PI * t) / DURATION);
    const el = 0.38;
    const [ct, st, ce, se] = [Math.cos(theta), Math.sin(theta), Math.cos(el), Math.sin(el)];
    const scale = Math.min((box.w - 40) / 6.2, (box.h - 56) / (2 * bz * ce + 2 * Math.hypot(bx, by) * se + 0.4));
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2 + 6;
    const project = (x: number, y: number, z: number): [number, number, number] => {
      const xr = x * ct - y * st;
      const yr = x * st + y * ct;
      return [cx + xr * scale, cy - (z * ce + yr * se) * scale, yr * ce - z * se];
    };

    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x, box.y, box.w, box.h);
    ctx.clip();

    // the box of the axes, its far edges fainter
    const corners = [-1, 1].flatMap((sx) => [-1, 1].flatMap((sy) => [-1, 1].map((sz) => [sx * bx, sy * by, sz * bz])));
    ctx.lineWidth = 1;
    for (let m = 0; m < 8; m += 1) {
      for (let n = m + 1; n < 8; n += 1) {
        const d = corners[m].filter((v, j) => v !== corners[n][j]).length;
        if (d !== 1) continue;
        const pm = project(corners[m][0], corners[m][1], corners[m][2]);
        const pn = project(corners[n][0], corners[n][1], corners[n][2]);
        ctx.strokeStyle = p.muted;
        ctx.globalAlpha = (pm[2] + pn[2]) / 2 > 0 ? 0.25 : 0.5;
        ctx.beginPath();
        ctx.moveTo(pm[0], pm[1]);
        ctx.lineTo(pn[0], pn[1]);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    const axes: [string, number, number, number][] = [
      ['PC1', 0, -by * 1.18, -bz],
      ['PC2', bx * 1.18, 0, -bz],
      ['PC3', -bx * 1.12, -by * 1.12, 0],
    ];
    for (const [name, x, y, z] of axes) {
      const [px, py] = project(x, y, z);
      label(ctx, name, px, py, p, { size: 11, color: p.muted, align: 'center', baseline: 'middle' });
    }

    // the cloud at the step, blended between the two kept steps around it
    const [i, f] = locate(cloudK, k);
    const a = i * nSamples * 3;
    const b = Math.min(i + 1, cloudK.length - 1) * nSamples * 3;
    ctx.fillStyle = p.accent;
    for (let s = 0; s < nSamples; s += 1) {
      const o = 3 * s;
      const x = cloud[a + o] + (cloud[b + o] - cloud[a + o]) * f;
      const y = cloud[a + o + 1] + (cloud[b + o + 1] - cloud[a + o + 1]) * f;
      const z = cloud[a + o + 2] + (cloud[b + o + 2] - cloud[a + o + 2]) * f;
      const [px, py, depth] = project(x, y, z);
      ctx.globalAlpha = depth > 0 ? 0.35 : 0.65;
      ctx.fillRect(px - 1, py - 1, 2, 2);
    }
    ctx.globalAlpha = 1;
    const pi = 3 * i;
    const pj = 3 * Math.min(i + 1, cloudK.length - 1);
    const pk = project(
      pick[pi] + (pick[pj] - pick[pi]) * f,
      pick[pi + 1] + (pick[pj + 1] - pick[pi + 1]) * f,
      pick[pi + 2] + (pick[pj + 2] - pick[pi + 2]) * f,
    );
    dot(ctx, pk[0], pk[1], 4, p.highlight, p.bg);
    ctx.restore();

    label(ctx, 'Samples in costate space', box.x + 14, box.y + 22, p, { size: 13, color: p.text, weight: 600 });
    label(ctx, 'first three principal components', box.x + 14, box.y + 40, p);
  }

  return {
    duration: DURATION,
    still: T_END + 1,
    height: (w) => (w >= 640 ? w * 0.5 : w * 1.78),
    draw(ctx, t, w, h, p) {
      const k = t < T_REVERSE ? 0 : kAt(t);
      const fade = 1 - clamp01((t - (T_END + HOLD_END)) / FADE);
      const [left, right] = layout(w, h);
      drawSynodic(ctx, left, t, k, fade, p);
      drawPca(ctx, right, t, k, p);
    },
  };
}
