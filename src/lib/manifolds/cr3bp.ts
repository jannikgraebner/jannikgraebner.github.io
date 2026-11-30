// the planar circular restricted three-body problem of the Earth and the Moon: a short RK4 propagator, a
// Newton corrector of symmetric periodic orbits, and the Lyapunov families at L1 and L2. all quantities are
// nondimensional, in the rotating frame with the Earth at x = -MU and the Moon at x = 1 - MU. ported from
// src/orbits.ts of the Beeson group's slides template (https://github.com/beeson-group/slides, MIT), which
// ported it from Claudio Vestini's website (MIT), and reduced to what the backdrop of this site draws

export const MU = 0.01215;

// the distance to a body within which a step is shortened
const NEAR = 0.15;

// a periodic orbit corrected to its half: the initial state on the x axis, the recorded x, y, z triples and
// times up to the next crossing of the x axis, and the time of that crossing (half the period)
export interface Member {
  s: Float64Array;
  path: number[];
  times: number[];
  t: number;
}

// a curve of the drawing: pts alternates x and y, times are the flight times of the points, T the last one
export interface Strand {
  pts: Float64Array;
  times: Float32Array;
  T: number;
}

// writes the time derivative of the state s into a. returns the smaller of the distance to the Moon and 0.4
// times the distance to the Earth, which step() uses to shorten the step near a body
export function accel(s: Float64Array, a: Float64Array): number {
  const x = s[0];
  const y = s[1];
  const z = s[2];
  const dx1 = x + MU;
  const dx2 = x - 1 + MU;
  const r1 = Math.sqrt(dx1 * dx1 + y * y + z * z);
  const r2 = Math.sqrt(dx2 * dx2 + y * y + z * z);
  const k1 = (1 - MU) / (r1 * r1 * r1);
  const k2 = MU / (r2 * r2 * r2);
  a[0] = s[3];
  a[1] = s[4];
  a[2] = s[5];
  a[3] = 2 * s[4] + x - k1 * dx1 - k2 * dx2;
  a[4] = -2 * s[3] + y - k1 * y - k2 * y;
  a[5] = -k1 * z - k2 * z;
  return r2 < r1 ? r2 : r1 * 0.4;
}

// the Jacobi constant of the state s, which the flow conserves
export function jacobi(s: Float64Array): number {
  const r1 = Math.hypot(s[0] + MU, s[1], s[2]);
  const r2 = Math.hypot(s[0] - 1 + MU, s[1], s[2]);
  const v2 = s[3] * s[3] + s[4] * s[4] + s[5] * s[5];
  return s[0] * s[0] + s[1] * s[1] + (2 * (1 - MU)) / r1 + (2 * MU) / r2 - v2;
}

const K1 = new Float64Array(6);
const K2 = new Float64Array(6);
const K3 = new Float64Array(6);
const K4 = new Float64Array(6);
const MID = new Float64Array(6);

// one RK4 step of s in place, of length h scaled down near either body. returns the step taken
export function step(s: Float64Array, h: number): number {
  const near = accel(s, K1);
  const dt = h * Math.min(1, near / NEAR);
  for (let i = 0; i < 6; i += 1) MID[i] = s[i] + 0.5 * dt * K1[i];
  accel(MID, K2);
  for (let i = 0; i < 6; i += 1) MID[i] = s[i] + 0.5 * dt * K2[i];
  accel(MID, K3);
  for (let i = 0; i < 6; i += 1) MID[i] = s[i] + dt * K3[i];
  accel(MID, K4);
  for (let i = 0; i < 6; i += 1) s[i] += (dt / 6) * (K1[i] + 2 * K2[i] + 2 * K3[i] + K4[i]);
  return dt;
}

// integrates from s0 until y changes sign after tmin, or until tmax. the crossing state is moved onto the x
// axis to first order
export function toCrossing(
  s0: Float64Array,
  h: number,
  tmin: number,
  tmax: number,
  path?: number[],
  times?: number[],
): { s: Float64Array; t: number; hit: boolean } {
  const s = Float64Array.from(s0);
  let t = 0;
  const record = () => {
    path?.push(s[0], s[1], s[2]);
    times?.push(t);
  };
  record();
  let prev = s[1];
  for (let n = 0; n < 100000; n += 1) {
    t += step(s, h);
    if (t > tmin && (s[1] === 0 || s[1] > 0 !== prev > 0)) {
      const a = new Float64Array(6);
      accel(s, a);
      const dt = -s[1] / s[4];
      for (let i = 0; i < 6; i += 1) s[i] += dt * a[i];
      t += dt;
      record();
      return { s, t, hit: true };
    }
    prev = s[1];
    record();
    if (t > tmax) return { s, t, hit: false };
  }
  return { s, t, hit: false };
}

// integrates from s0 for the time tmax, recording every point, and stops early when stop(s) holds
export function propagate(
  s0: Float64Array,
  h: number,
  tmax: number,
  path: number[],
  times: number[],
  stop?: (s: Float64Array) => boolean,
): Float64Array {
  const s = Float64Array.from(s0);
  let t = 0;
  path.push(s[0], s[1], s[2]);
  times.push(t);
  while (t < tmax) {
    t += step(s, h);
    path.push(s[0], s[1], s[2]);
    times.push(t);
    if (stop?.(s)) break;
  }
  return s;
}

// Newton correction of an orbit symmetric about the x axis that starts on it: the y velocity is adjusted
// until the x velocity at the next crossing vanishes within 1e-6. returns null when no crossing is found or
// a Newton step is larger than 0.1, the symptom of a singular derivative
export function correct(s0: Float64Array, h: number, tmin: number, tmax: number, iters: number): Member | null {
  const s = Float64Array.from(s0);
  for (let it = 0; it < iters; it += 1) {
    const base = toCrossing(s, h, tmin, tmax);
    if (!base.hit) return null;
    const f = base.s[3];
    if (Math.abs(f) < 1e-6) break;
    const d = 1e-6;
    const sp = Float64Array.from(s);
    sp[4] += d;
    const r = toCrossing(sp, h, tmin, tmax);
    if (!r.hit) return null;
    const dx = f / ((r.s[3] - f) / d);
    if (Math.abs(dx) >= 0.1) return null;
    s[4] -= dx;
  }
  const path: number[] = [];
  const times: number[] = [];
  const r = toCrossing(s, h, tmin, tmax, path, times);
  return r.hit && Math.abs(r.s[3]) < 1e-5 ? { s, path, times, t: r.t } : null;
}

// a geometric ramp from a up to b
export function ramp(a: number, b: number, factor: number): number[] {
  const out: number[] = [];
  for (let x = a; x < b; x *= factor) out.push(x);
  return out;
}

// x of the collinear point L1 or L2, by Newton on the balance of forces along the x axis
export function lagrange(n: 1 | 2): number {
  let x = n === 1 ? 1 - MU - Math.cbrt(MU / 3) : 1 - MU + Math.cbrt(MU / 3);
  for (let i = 0; i < 30; i += 1) {
    const d1 = x + MU;
    const d2 = x - 1 + MU;
    const f = x - ((1 - MU) * Math.sign(d1)) / (d1 * d1) - (MU * Math.sign(d2)) / (d2 * d2);
    const df = 1 + (2 * (1 - MU)) / Math.abs(d1 * d1 * d1) + (2 * MU) / Math.abs(d2 * d2 * d2);
    x -= f / df;
  }
  return x;
}

// the planar Lyapunov orbit at L1 or L2 whose crossing of the x axis on the side away from the Moon lies at
// the distance A from the point. it is continued from the linearized motion at the point over a ramp of
// amplitudes, each seeded by extrapolation from the two before it
export function lyapunov(n: 1 | 2, A: number, h: number): Member | null {
  const xL = lagrange(n);
  const d1 = Math.abs(xL + MU);
  const d2 = Math.abs(xL - 1 + MU);
  const c2 = (1 - MU) / (d1 * d1 * d1) + MU / (d2 * d2 * d2);
  const w2 = (2 - c2 + Math.sqrt(9 * c2 * c2 - 8 * c2)) / 2;
  const guess = (x0: number) => {
    const s = new Float64Array(6);
    s[0] = x0;
    s[4] = ((xL - x0) * (w2 + 1 + 2 * c2)) / 2;
    return s;
  };
  const sign = n === 1 ? -1 : 1;
  let prev: Member | null = null;
  let prev2: Member | null = null;
  for (const amplitude of [...ramp(0.003, A, 1.2), A]) {
    const x0 = xL + sign * amplitude;
    let r: Member | null = null;
    if (prev && prev2) {
      const s0 = Float64Array.from(prev.s);
      s0[0] = x0;
      s0[4] = prev.s[4] + ((prev.s[4] - prev2.s[4]) / (prev.s[0] - prev2.s[0])) * (x0 - prev.s[0]);
      r = correct(s0, h, 0.3, 6, 6);
    }
    r ??= correct(guess(x0), h, 0.3, 6, 8);
    // a jump of more than a third in the half period leaves the family
    if (!r || (prev && Math.abs(r.t - prev.t) > prev.t / 3)) return null;
    prev2 = prev;
    prev = r;
  }
  return prev;
}

// the whole orbit from its half, mirrored in the x axis
export function closed(m: Member): Strand {
  const n = m.times.length;
  const count = 2 * n - 1;
  const pts = new Float64Array(2 * count);
  const times = new Float32Array(count);
  for (let i = 0; i < n; i += 1) {
    pts[2 * i] = m.path[3 * i];
    pts[2 * i + 1] = m.path[3 * i + 1];
    times[i] = m.times[i];
  }
  for (let i = n - 2, k = n; i >= 0; i -= 1, k += 1) {
    pts[2 * k] = m.path[3 * i];
    pts[2 * k + 1] = -m.path[3 * i + 1];
    times[k] = 2 * m.t - m.times[i];
  }
  return { pts, times, T: 2 * m.t };
}

// a strand from a recorded flight of x, y, z triples
export function open(path: number[], times: number[]): Strand {
  const n = times.length;
  const pts = new Float64Array(2 * n);
  for (let i = 0; i < n; i += 1) {
    pts[2 * i] = path[3 * i];
    pts[2 * i + 1] = path[3 * i + 1];
  }
  return { pts, times: Float32Array.from(times), T: times[n - 1] };
}
