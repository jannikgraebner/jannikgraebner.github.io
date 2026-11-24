// a recovery with neural costate guidance (Graebner and Beeson, the JGCD manuscript and AAS 27-656), after the scene
// of Auto_GNC (sample 0663 of the L1 test set, from a high Earth orbit to an L1 halo orbit): the spacecraft thrusts
// along its nominal plan, its engine fails for a while and it coasts off the plan, and then the network is queried
// for new costates from the state the spacecraft is in, four times, and the spacecraft flies the replanned thrust
// arcs (red) and coasts (ink) on to the halo orbit about L1, where it arrives
import { clamp01, dot, fit, label, polyline, bounds, type Palette, type View } from './draw';
import { loadPack } from './pack';
import type { Animation } from './stage';

const FLOWN = 1.2;
const OUTAGE = 2;
const T_OUTAGE = FLOWN;
const T_QUERY = T_OUTAGE + OUTAGE;
const PAUSE = 0.7;
const STEP = 0.6;
const TAIL = 6;
const HOLD_END = 3.2;
const FADE = 0.4;

export async function guidance(url: string): Promise<Animation> {
  const pack = await loadPack(url);
  const nominal = pack.get('nominal');
  const flown = pack.get('flown');
  const outage = pack.get('outage');
  const recovery = pack.get('recovery');
  const recoveryE = pack.get('recovery_e');
  const thrust = pack.get('recovery_thrust');
  const initial = pack.get('initial');
  const target = pack.get('target');
  const queries = pack.get('queries');
  const queryE = pack.get('query_e');
  const l1 = pack.get('l1');
  const mu: number = pack.meta.mu;
  const tuDays: number = pack.meta.tu_days;
  const firstQueryDays: number = pack.meta.first_query_days;
  const replans: number = pack.meta.replans;
  const nQueries = queryE.length;
  const eEnd = recoveryE[recoveryE.length - 1];
  const [xRange, yRange] = bounds(nominal, initial, target, recovery);

  // the clock of the recovery, the elapsed time e since the first query: a pause at each query, short steps between
  // the queries, and the long rest of the way after the last one
  const keys: [number, number][] = [[T_QUERY, 0]];
  for (let q = 0; q < nQueries; q += 1) {
    const [t] = keys[keys.length - 1];
    keys.push([t + PAUSE, queryE[q]]);
    keys.push([t + PAUSE + (q < nQueries - 1 ? STEP : TAIL), q < nQueries - 1 ? queryE[q + 1] : eEnd]);
  }
  const tArrive = keys[keys.length - 1][0];
  const duration = tArrive + HOLD_END + FADE;
  const queryTimes = keys.filter((_, j) => j % 2 === 0 && j < 2 * nQueries).map(([t]) => t);

  const eAt = (t: number): number => {
    if (t <= keys[0][0]) return 0;
    for (let j = 1; j < keys.length; j += 1) {
      const [t0, e0] = keys[j - 1];
      const [t1, e1] = keys[j];
      if (t <= t1) return e0 + (e1 - e0) * clamp01((t - t0) / (t1 - t0));
    }
    return eEnd;
  };

  // the recovery up to e, in runs of thrust and coast; returns where it ends
  // the segment from point j to point j + 1 has the thrust state of point j
  function drawRecovery(ctx: CanvasRenderingContext2D, view: View, e: number, p: Palette): [number, number] {
    const n = recoveryE.length;
    let m = 0;
    while (m < n - 1 && recoveryE[m + 1] <= e) m += 1;
    let ex = recovery[2 * m];
    let ey = recovery[2 * m + 1];
    if (m < n - 1) {
      const f = clamp01((e - recoveryE[m]) / (recoveryE[m + 1] - recoveryE[m] || 1));
      ex += (recovery[2 * m + 2] - ex) * f;
      ey += (recovery[2 * m + 3] - ey) * f;
    }
    let j = 0;
    while (j <= m) {
      const on = thrust[j] > 0.5;
      ctx.strokeStyle = on ? p.highlight : p.text;
      ctx.lineWidth = on ? 2 : 1.4;
      ctx.beginPath();
      ctx.moveTo(view.px(recovery[2 * j]), view.py(recovery[2 * j + 1]));
      let k = j + 1;
      while (k <= m && thrust[k] > 0.5 === on) {
        ctx.lineTo(view.px(recovery[2 * k]), view.py(recovery[2 * k + 1]));
        k += 1;
      }
      if (k <= m) ctx.lineTo(view.px(recovery[2 * k]), view.py(recovery[2 * k + 1]));
      else ctx.lineTo(view.px(ex), view.py(ey));
      ctx.stroke();
      j = k;
    }
    return [ex, ey];
  }

  function diamond(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, p: Palette) {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
    ctx.fillStyle = p.bg;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = p.accent;
    ctx.stroke();
  }

  return {
    duration,
    still: tArrive + 1,
    height: (w) => (w >= 640 ? w * 0.56 : w * 0.82),
    draw(ctx, t, w, h, p) {
      const top = 52;
      const view = fit({ x: 0, y: top, w, h: h - top }, xRange, yRange, w >= 640 ? 22 : 10);
      const fade = 1 - clamp01((t - (tArrive + HOLD_END)) / FADE);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // what is there from the start: the orbits, the nominal plan, the Earth, the Moon, and L1
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = p.initial;
      polyline(ctx, initial, view);
      ctx.strokeStyle = p.target;
      polyline(ctx, target, view);
      ctx.strokeStyle = p.muted;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([1, 4]);
      polyline(ctx, nominal, view);
      ctx.setLineDash([]);
      dot(ctx, view.px(-mu), view.py(0), 7, p.earth);
      dot(ctx, view.px(1 - mu), view.py(0), 4.5, p.moon);
      const [lx, ly] = [view.px(l1[0]), view.py(l1[1])];
      ctx.strokeStyle = p.muted;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(lx - 3.5, ly - 3.5);
      ctx.lineTo(lx + 3.5, ly + 3.5);
      ctx.moveTo(lx + 3.5, ly - 3.5);
      ctx.lineTo(lx - 3.5, ly + 3.5);
      ctx.stroke();
      label(ctx, 'L1', lx - 6, ly - 8, p, { size: 11, color: p.muted, align: 'right' });

      ctx.globalAlpha = fade;
      // the thrust along the plan, then the outage
      ctx.strokeStyle = p.highlight;
      ctx.lineWidth = 2;
      let head = polyline(ctx, flown, view, clamp01(t / FLOWN));
      if (t > T_OUTAGE) {
        ctx.strokeStyle = p.subtle;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        head = polyline(ctx, outage, view, clamp01((t - T_OUTAGE) / OUTAGE));
        ctx.setLineDash([]);
      }
      const e = eAt(t);
      if (t > T_QUERY) head = drawRecovery(ctx, view, e, p);

      // the queries reached so far, each numbered
      let asked = 0;
      for (let q = 0; q < nQueries; q += 1) {
        if (t < queryTimes[q]) continue;
        asked = q + 1;
        const pop = clamp01((t - queryTimes[q]) / 0.25);
        const [qx, qy] = [view.px(queries[2 * q]), view.py(queries[2 * q + 1])];
        diamond(ctx, qx, qy, 3 + 2.5 * pop, p);
        label(ctx, String(q + 1), qx - 10, qy + 4, p, { size: 12, color: p.accent, align: 'right', weight: 700 });
      }
      const arrived = t >= tArrive;
      dot(ctx, view.px(head[0]), view.py(head[1]), arrived ? 5 : 3.8, arrived ? p.target : p.text, p.bg);
      ctx.globalAlpha = 1;

      // what is happening, and the mission time once the recovery runs
      let status = 'Thrusting along the nominal plan';
      if (t >= T_OUTAGE) status = 'Engine outage: coasting off the plan';
      const pausedAt = queryTimes.findIndex((qt) => t >= qt && t < qt + PAUSE);
      if (pausedAt >= 0) status = `Network query ${pausedAt + 1}: new costates from the current state`;
      else if (t >= T_QUERY) status = `Flying the replanned trajectory (${asked} ${asked === 1 ? 'query' : 'queries'})`;
      if (arrived) status = `Arrived on the halo orbit: ${nQueries} queries, ${replans} replans`;
      label(ctx, status, 14, 22, p, { size: 13, color: p.text, weight: 600 });
      if (t >= T_QUERY) label(ctx, `t = ${(firstQueryDays + e * tuDays).toFixed(1)} days`, 14, 40, p);
    },
  };
}
