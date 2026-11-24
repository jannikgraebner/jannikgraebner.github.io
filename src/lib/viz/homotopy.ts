// the homotopy of Graebner and Beeson (JAS 73, 91, 2026), after the scene of the talk deck: the mass parameter is
// stepped from Jupiter-Europa (h = 0) to Saturn-Titan (h = 1) by 0.1, and at each step MCMC (MALA) chains carry the
// samples of the diffusion model to the new system. on the left the transfer of one sample of the step between the
// initial and the target distant retrograde orbit, about the secondary; on the right the time of flight and the fuel
// of the feasible samples of the step, the Pareto-optimal ones in the accent colour and the sample on the left ringed
import { clamp01, dot, ease, fit, label, polyline, type Box, type Palette } from './draw';
import { loadPack } from './pack';
import type { Animation } from './stage';

const START = 0.4;
// each step is held while its transfer is traced, then the samples move on to the next step
const DWELL = 1.3;
const TRACE = 0.8;
const MOVE = 0.8;
const HOLD_END = 2.2;

export async function homotopy(url: string): Promise<Animation> {
  const pack = await loadPack(url);
  const initial = pack.get('initial');
  const target = pack.get('target');
  const transfer = pack.get('transfer');
  const samples = pack.get('samples');
  const pareto = pack.get('pareto');
  const paretoN = pack.get('pareto_n');
  const pick = pack.get('pick');
  const [steps, nInitial] = pack.shape('initial');
  const nTarget = pack.shape('target')[1];
  const nTransfer = pack.shape('transfer')[1];
  const nSamples = pack.shape('samples')[1];
  const nPareto = pack.shape('pareto')[1];
  const h: number[] = pack.meta.h;
  const revolutions: number[] = pack.meta.revolutions;
  const [systemA, systemB]: string[] = pack.meta.systems;
  const xPlot: [number, number] = pack.meta.plot.x;
  const yPlot: [number, number] = pack.meta.plot.y;
  const duration = START + (steps - 1) * (DWELL + MOVE) + DWELL + HOLD_END;

  // the orbits of the left panel at a step between i and i + 1
  const dro = (orbits: Float32Array, n: number, i: number, f: number) => {
    const out = new Float32Array(2 * n);
    const a = i * 2 * n;
    const b = Math.min(i + 1, steps - 1) * 2 * n;
    for (let j = 0; j < 2 * n; j += 1) out[j] = orbits[a + j] + (orbits[b + j] - orbits[a + j]) * f;
    return out;
  };

  // which step the clock is at: the step i, the fraction f of the move to the next, and how far its transfer is traced
  const state = (t: number): { i: number; f: number; trace: number } => {
    const s = Math.max(0, t - START);
    const i = Math.min(steps - 1, Math.floor(s / (DWELL + MOVE)));
    const into = s - i * (DWELL + MOVE);
    if (i === steps - 1 || into < DWELL) return { i, f: 0, trace: t < START ? 0 : clamp01(into / TRACE) };
    return { i, f: ease((into - DWELL) / MOVE), trace: 1 };
  };

  const layout = (w: number, hgt: number): [Box, Box] =>
    w >= 640
      ? [
          { x: 0, y: 0, w: w * 0.42, h: hgt },
          { x: w * 0.42, y: 0, w: w * 0.58, h: hgt },
        ]
      : [
          { x: 0, y: 0, w, h: w * 0.95 },
          { x: 0, y: w * 0.95, w, h: hgt - w * 0.95 },
        ];

  function drawOrbits(ctx: CanvasRenderingContext2D, box: Box, i: number, f: number, trace: number, p: Palette) {
    const bar = 46;
    const view = fit({ ...box, y: box.y + 44, h: box.h - 44 - bar }, [-0.08, 0.08], [-0.15, 0.15], 6);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = p.initial;
    polyline(ctx, dro(initial, nInitial, i, f), view);
    ctx.strokeStyle = p.target;
    polyline(ctx, dro(target, nTarget, i, f), view);
    dot(ctx, view.px(0), view.py(0), 3, p.muted);

    ctx.strokeStyle = p.highlight;
    ctx.lineWidth = 0.9;
    ctx.globalAlpha = 0.9 * (1 - f);
    const end = polyline(ctx, transfer, view, trace, i * nTransfer, nTransfer);
    ctx.globalAlpha = 1 - f;
    if (trace > 0) dot(ctx, view.px(end[0]), view.py(end[1]), 3, p.highlight, p.bg);
    ctx.globalAlpha = 1;

    const step = f > 0.5 ? Math.min(i + 1, steps - 1) : i;
    label(ctx, `h = ${h[step].toFixed(1)}`, box.x + 14, box.y + 22, p, { size: 13, color: p.text, weight: 600 });
    label(ctx, `transfer of ${revolutions[step]} revolutions`, box.x + 14, box.y + 40, p);

    // the progress of the homotopy, from one system to the other
    const x0 = box.x + 18;
    const x1 = box.x + box.w - 18;
    const y = box.y + box.h - 30;
    ctx.strokeStyle = p.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
    for (let s = 0; s < steps; s += 1) dot(ctx, x0 + ((x1 - x0) * s) / (steps - 1), y, 2, p.muted);
    const at = (i + f) / (steps - 1);
    dot(ctx, x0 + (x1 - x0) * at, y, 5, p.accent, p.bg);
    label(ctx, systemA, x0, y + 20, p, { size: 11, color: p.subtle, align: 'left' });
    label(ctx, systemB, x1, y + 20, p, { size: 11, color: p.subtle, align: 'right' });
  }

  function drawPlot(ctx: CanvasRenderingContext2D, box: Box, i: number, f: number, p: Palette) {
    const left = box.x + 52;
    const right = box.x + box.w - 14;
    const top = box.y + 52;
    const bottom = box.y + box.h - 44;
    const px = (x: number) => left + ((x - xPlot[0]) / (xPlot[1] - xPlot[0])) * (right - left);
    const py = (y: number) => bottom - ((y - yPlot[0]) / (yPlot[1] - yPlot[0])) * (bottom - top);

    // the grid and its numbers
    ctx.lineWidth = 1;
    ctx.strokeStyle = p.line;
    for (let x = 40; x <= xPlot[1]; x += 10) {
      ctx.beginPath();
      ctx.moveTo(px(x), top);
      ctx.lineTo(px(x), bottom);
      ctx.stroke();
      label(ctx, String(x), px(x), bottom + 16, p, { size: 11, color: p.muted, align: 'center' });
    }
    for (let y = 110; y <= yPlot[1]; y += 10) {
      ctx.beginPath();
      ctx.moveTo(left, py(y));
      ctx.lineTo(right, py(y));
      ctx.stroke();
      label(ctx, String(y), left - 8, py(y), p, { size: 11, color: p.muted, align: 'right', baseline: 'middle' });
    }
    label(ctx, 'Time of flight [TU]', (left + right) / 2, bottom + 34, p, { size: 11, color: p.subtle, align: 'center' });
    ctx.save();
    ctx.translate(box.x + 14, (top + bottom) / 2);
    ctx.rotate(-Math.PI / 2);
    label(ctx, 'Fuel Δm [kg]', 0, 0, p, { size: 11, color: p.subtle, align: 'center', baseline: 'middle' });
    ctx.restore();

    // the samples, each moving to its match at the next step
    const a = i * nSamples * 2;
    const b = Math.min(i + 1, steps - 1) * nSamples * 2;
    ctx.fillStyle = p.muted;
    ctx.globalAlpha = 0.45;
    for (let s = 0; s < 2 * nSamples; s += 2) {
      const x = samples[a + s] + (samples[b + s] - samples[a + s]) * f;
      const y = samples[a + s + 1] + (samples[b + s + 1] - samples[a + s + 1]) * f;
      ctx.fillRect(px(x) - 1, py(y) - 1, 2, 2);
    }

    // the Pareto fronts of the two steps, one fading into the other
    const front = (step: number, alpha: number) => {
      if (alpha <= 0) return;
      const o = step * nPareto * 2;
      const n = paretoN[step];
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let j = 0; j < n; j += 1) {
        const x = px(pareto[o + 2 * j]);
        const y = py(pareto[o + 2 * j + 1]);
        if (j === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      for (let j = 0; j < n; j += 1) dot(ctx, px(pareto[o + 2 * j]), py(pareto[o + 2 * j + 1]), 2.4, p.accent);
    };
    front(i, 1 - f);
    front(Math.min(i + 1, steps - 1), f);
    ctx.globalAlpha = 1 - f;
    dot(ctx, px(pick[2 * i]), py(pick[2 * i + 1]), 4.5, 'transparent', p.highlight);
    ctx.globalAlpha = 1;

    label(ctx, 'Feasible samples', box.x + 14, box.y + 22, p, { size: 13, color: p.text, weight: 600 });
    label(ctx, 'time of flight and fuel, with the Pareto front', box.x + 14, box.y + 40, p);
  }

  return {
    duration,
    still: duration - 1,
    height: (w) => (w >= 640 ? w * 0.46 : w * 1.85),
    draw(ctx, t, w, hgt, p) {
      const { i, f, trace } = state(t);
      const [leftBox, rightBox] = layout(w, hgt);
      drawOrbits(ctx, leftBox, i, f, trace, p);
      drawPlot(ctx, rightBox, i, f, p);
    },
  };
}
