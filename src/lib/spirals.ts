// low-thrust spirals: a spacecraft on a circular orbit about a central body thrusts along its velocity
// (or against it) with a small constant acceleration and spirals outward (or inward) over a few
// revolutions, the shape of a many-revolution electric-propulsion transfer. two-body dynamics in
// normalized units (gravitational parameter 1, so a circular orbit of radius 1 has speed 1 and period
// 2 pi), integrated with fourth-order Runge-Kutta. src/lib/backdrop.ts draws the result

// a point of the trail and the angle the craft had swept around the central body when it passed there
export interface TrailPoint {
  x: number;
  y: number;
  swept: number;
}

export interface Craft {
  x: number;
  y: number;
  vx: number;
  vy: number;
  // true thrusts along the velocity and raises the orbit, false thrusts against it and lowers it
  raise: boolean;
  accel: number;
  // the radius at which the thrust stops
  rStop: number;
  // a transfer thrusts, coasts a while on its final orbit, and then leaves the picture. a craft that
  // has left keeps moving unseen, so that its trail goes on fading as if it were still there
  phase: 'thrust' | 'coast' | 'gone';
  coastLeft: number;
  trail: TrailPoint[];
  // the total angle swept around the central body, in radians, whichever way the craft turns
  swept: number;
  // the craft's own clock and the time since its last trail point
  t: number;
  sinceSample: number;
}

export type Random = () => number;

export const STEP = 0.02;
export const SAMPLE = 0.06;
// the trail fades over the last this many revolutions, so that it always shows a stretch of spiral
// whose radius visibly grows or shrinks along it (a fade by time would show five rings on the inner
// orbits and a short arc on the outer ones)
export const TRAIL_TURNS = 2;
const TRAIL_ANGLE = TRAIL_TURNS * 2 * Math.PI;
export const COAST = 6;
export const R_INNER: [number, number] = [1.1, 1.3];
export const R_OUTER: [number, number] = [2.4, 2.8];
// the thrust as a fraction of the local gravity at the outer radius. above about 5 percent the orbit
// no longer stays nearly circular, the spiral turns eccentric and overshoots its outer radius. at the
// cutoff the craft still drifts outward (or inward), hence its final orbit is a few percent eccentric,
// and a raising craft swings out to at most about R_OUTER (1 + 2 * 0.05)
export const THRUST_RATIO: [number, number] = [0.035, 0.05];
// the largest radius a craft reaches, which the drawing fits into its box
export const R_EXTENT = R_OUTER[1] * (1 + 2 * THRUST_RATIO[1]) + 0.05;

const lerp = ([a, b]: [number, number], u: number) => a + (b - a) * u;

// the thrust acceleration that makes a spiral between rIn and rOut sweep `revs` revolutions (spawn picks
// the thrust instead and lets the revolutions follow, about 3 to 5). on a slow spiral the orbit stays
// nearly circular, da/dt = 2 accel sqrt(a^3) and dtheta/dt = a^(-3/2), hence the
// angle swept is (1/rIn^2 - 1/rOut^2) / (4 accel)
export function accelFor(rIn: number, rOut: number, revs: number): number {
  return (1 / rIn ** 2 - 1 / rOut ** 2) / (4 * 2 * Math.PI * revs);
}

// the position and velocity of a craft already on a slow spiral at radius r: the circular speed plus the
// radial drift dr/dt = +-2 accel r^(3/2) of the spiral. a craft that started from a plain circular orbit
// would carry an eccentricity of about twice the thrust over gravity for the whole transfer
export function onSpiral(r: number, angle: number, turn: 1 | -1, raise: boolean, accel: number) {
  const v = Math.sqrt(1 / r);
  const drift = (raise ? 2 : -2) * accel * r ** 1.5;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return { x: r * cos, y: r * sin, vx: drift * cos - turn * v * sin, vy: drift * sin + turn * v * cos };
}

// a new transfer: outward seven times in ten, unless `raise` says which way
export function spawn(rand: Random, t = 0, raise = rand() < 0.7): Craft {
  const rIn = lerp(R_INNER, rand());
  const rOut = lerp(R_OUTER, rand());
  const angle = rand() * 2 * Math.PI;
  // counterclockwise or clockwise
  const turn = rand() < 0.5 ? 1 : -1;
  const accel = lerp(THRUST_RATIO, rand()) / rOut ** 2;
  const { x, y, vx, vy } = onSpiral(raise ? rIn : rOut, angle, turn, raise, accel);
  return {
    x,
    y,
    vx,
    vy,
    raise,
    accel,
    rStop: raise ? rOut : rIn,
    phase: 'thrust',
    coastLeft: COAST,
    trail: [{ x, y, swept: 0 }],
    swept: 0,
    t,
    sinceSample: 0,
  };
}

type State = [number, number, number, number];

function derivative([x, y, vx, vy]: State, thrust: number): State {
  const r3 = Math.hypot(x, y) ** 3;
  const v = Math.hypot(vx, vy);
  return [vx, vy, -x / r3 + (thrust * vx) / v, -y / r3 + (thrust * vy) / v];
}

export function step(c: Craft, h: number) {
  const thrust = c.phase === 'thrust' ? (c.raise ? c.accel : -c.accel) : 0;
  const s: State = [c.x, c.y, c.vx, c.vy];
  const add = (a: State, b: State, k: number): State => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2], a[3] + k * b[3]];
  const k1 = derivative(s, thrust);
  const k2 = derivative(add(s, k1, h / 2), thrust);
  const k3 = derivative(add(s, k2, h / 2), thrust);
  const k4 = derivative(add(s, k3, h), thrust);
  [c.x, c.y, c.vx, c.vy] = s.map((value, i) => value + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i])) as State;
}

// moves a craft on by dt in fixed steps, records its trail, and drops the trail points that have faded
export function advance(c: Craft, dt: number) {
  let left = dt;
  while (left > 1e-9) {
    const h = Math.min(STEP, left);
    left -= h;
    c.t += h;
    const before = Math.atan2(c.y, c.x);
    step(c, h);
    // the change of angle in one step is far below pi, hence the wrap-around is unambiguous
    let turn = Math.atan2(c.y, c.x) - before;
    if (turn > Math.PI) turn -= 2 * Math.PI;
    else if (turn < -Math.PI) turn += 2 * Math.PI;
    // once the craft has left, its trail fades four times as fast, so the next transfer starts soon
    c.swept += Math.abs(turn) * (c.phase === 'gone' ? 4 : 1);
    if (c.phase === 'gone') continue;
    c.sinceSample += h;
    if (c.sinceSample >= SAMPLE) {
      c.sinceSample = 0;
      c.trail.push({ x: c.x, y: c.y, swept: c.swept });
    }
    const r = Math.hypot(c.x, c.y);
    if (c.phase === 'thrust' && (c.raise ? r >= c.rStop : r <= c.rStop)) c.phase = 'coast';
    else if (c.phase === 'coast') {
      c.coastLeft -= h;
      if (c.coastLeft <= 0) c.phase = 'gone';
    }
  }
  let faded = 0;
  while (faded < c.trail.length && c.swept - c.trail[faded].swept > TRAIL_ANGLE) faded += 1;
  if (faded > 0) c.trail.splice(0, faded);
}

// how far a trail point has faded, from 0 (just drawn) to 1 (gone)
export function fadeOf(c: Craft, point: TrailPoint): number {
  return Math.min(1, (c.swept - point.swept) / TRAIL_ANGLE);
}

export interface Scene {
  crafts: Craft[];
  rand: Random;
}

// about the time from one spawn to the next: a transfer of 40 to 55, the coast, and the fade-out
export const CYCLE = 65;

// a scene starts part of the way into each transfer, the crafts spread evenly over one cycle so that
// they do not leave and start over together, and the second craft spirals inward
export function createScene(count: number, rand: Random): Scene {
  const crafts = Array.from({ length: count }, (_, i) => {
    const craft = spawn(rand, 0, i !== 1);
    advance(craft, ((i + 0.3 * rand()) / count) * CYCLE);
    return craft;
  });
  return { crafts, rand };
}

// a craft whose trail has faded out entirely is replaced by a new transfer
export function advanceScene(scene: Scene, dt: number) {
  scene.crafts = scene.crafts.map((craft) => {
    advance(craft, dt);
    return craft.phase === 'gone' && craft.trail.length === 0 ? spawn(scene.rand, craft.t) : craft;
  });
}

// a small seeded generator (mulberry32), for tests and for a reproducible still frame
export function seeded(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
