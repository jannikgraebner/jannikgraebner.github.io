// the drawings of the backdrop: the stable and unstable manifold tubes of Lyapunov orbits of the Earth-Moon
// system, as in the backdrops `tubes` and `wideRibbon` of the Beeson group's slides template (src/scenes.ts
// there, MIT). each is a list of lines in the rotating frame, the orbits themselves first
import { MU, closed, lagrange, lyapunov, open, propagate, step, type Member, type Strand } from './cr3bp.ts';

// a line is an orbit, or a flight on its stable or unstable manifold
export type Kind = 'orbit' | 'stable' | 'unstable';
export interface Line extends Strand {
  kind: Kind;
}

// the integration step, nondimensional
const H = 0.004;

// a flight ends at the surface of a body (radii of 6378 km and 1738 km over 384400 km) or far from the system
const stopped = (u: Float64Array): boolean =>
  Math.hypot(u[0] + MU, u[1]) < 0.0166 || Math.hypot(u[0] - 1 + MU, u[1]) < 0.0045 || Math.hypot(u[0] - 0.8, u[1]) > 2.4;

// the flight mirrored in the x axis with time reversed, the symmetry of the problem that turns an unstable
// manifold into a stable one
export function mirrored(s: Strand): Strand {
  const n = s.times.length;
  const pts = new Float64Array(2 * n);
  const times = new Float32Array(n);
  const end = s.times[n - 1];
  for (let i = 0; i < n; i += 1) {
    pts[2 * i] = s.pts[2 * (n - 1 - i)];
    pts[2 * i + 1] = -s.pts[2 * (n - 1 - i) + 1];
    times[i] = end - s.times[n - 1 - i];
  }
  return { pts, times, T: end };
}

// states of the orbit, one per step over its period T
function sampled(orbit: Member, T: number): Float64Array[] {
  const states: Float64Array[] = [];
  const s = Float64Array.from(orbit.s);
  for (let t = 0; t < T; t += step(s, H)) states.push(Float64Array.from(s));
  return states;
}

// a copy of the state, kicked by plus or minus 1e-5 along its velocity
function kicked(s0: Float64Array, sign: number): Float64Array {
  const v = Math.hypot(s0[3], s0[4]);
  const k = Float64Array.from(s0);
  k[3] += (sign * 1e-5 * s0[3]) / v;
  k[4] += (sign * 1e-5 * s0[4]) / v;
  return k;
}

// the tubes of the Lyapunov orbit of amplitude A at Ln: flights of `span` periods from `phases` states along
// the orbit, kicked to either side, each with its stable mirror
export function tubes(n: 1 | 2, A: number, phases: number, span: number): Line[] {
  const orbit = lyapunov(n, A, H);
  if (!orbit) return [];
  const whole = closed(orbit);
  const states = sampled(orbit, whole.T);
  const out: Line[] = [{ ...whole, kind: 'orbit' }];
  for (let k = 0; k < phases; k += 1) {
    const i = Math.floor((k / phases) * states.length);
    for (const sign of [1, -1]) {
      const path: number[] = [];
      const times: number[] = [];
      propagate(kicked(states[i], sign), H, span * whole.T, path, times, stopped);
      const flight = open(path, times);
      out.push({ ...flight, kind: 'unstable' }, { ...mirrored(flight), kind: 'stable' });
    }
  }
  return out;
}

// unit directions of the unstable manifold along the orbit, one per sampled state: a small offset is flown
// beside the orbit and rescaled at each step, so after a period it lies along the most unstable direction,
// with a sign that is continuous along the orbit
function unstableDirections(orbit: Member, T: number): { states: Float64Array[]; dirs: Float64Array[] } {
  const e = 1e-7;
  let offset = new Float64Array(6);
  offset[0] = 1;
  const states: Float64Array[] = [];
  const dirs: Float64Array[] = [];
  for (let lap = 0; lap < 3; lap += 1) {
    // the orbit is unstable, so the reference restarts on it each lap
    const a = Float64Array.from(orbit.s);
    const b = Float64Array.from(orbit.s);
    for (let i = 0; i < 6; i += 1) b[i] += e * offset[i];
    for (let t = 0; t < T; ) {
      t += step(a, H);
      step(b, H);
      const d = new Float64Array(6);
      let norm = 0;
      for (let i = 0; i < 6; i += 1) {
        d[i] = b[i] - a[i];
        norm += d[i] * d[i];
      }
      norm = Math.sqrt(norm);
      for (let i = 0; i < 6; i += 1) {
        d[i] /= norm;
        b[i] = a[i] + e * d[i];
      }
      offset = d;
      if (lap === 2) {
        states.push(Float64Array.from(a));
        dirs.push(d);
      }
    }
  }
  return { states, dirs };
}

// the tube of the L1 Lyapunov orbit of amplitude A toward the Earth as a dense ribbon: one flight from each
// of `phases` states, ended at its `crossings`-th crossing of the x axis after it has left L1, with its
// stable mirror
export function ribbon(A: number, phases: number, crossings: number, kick = 1e-5): Line[] {
  const orbit = lyapunov(1, A, H);
  if (!orbit) return [];
  const whole = closed(orbit);
  const { states, dirs } = unstableDirections(orbit, whole.T);
  const xL = lagrange(1);
  // the branch toward the Earth, chosen from a trial flight
  let sign = 1;
  {
    const u = Float64Array.from(states[0]);
    for (let i = 0; i < 6; i += 1) u[i] += kick * dirs[0][i];
    const path: number[] = [];
    propagate(u, H, 12, path, [], (v) => Math.abs(v[0] - xL) > 0.1);
    if (path[path.length - 3] > xL) sign = -1;
  }
  const out: Line[] = [{ ...whole, kind: 'orbit' }];
  for (let k = 0; k < phases; k += 1) {
    const i = Math.floor((k / phases) * states.length);
    const u = Float64Array.from(states[i]);
    for (let j = 0; j < 6; j += 1) u[j] += sign * kick * dirs[i][j];
    let count = 0;
    let y = u[1];
    let left = false;
    const path: number[] = [];
    const times: number[] = [];
    propagate(u, H, 40, path, times, (v) => {
      if (v[0] < xL - 0.2) left = true;
      if (left && y * v[1] < 0) count += 1;
      y = v[1];
      return count >= crossings || stopped(v);
    });
    const flight = open(path, times);
    out.push({ ...flight, kind: 'unstable' }, { ...mirrored(flight), kind: 'stable' });
  }
  return out;
}
