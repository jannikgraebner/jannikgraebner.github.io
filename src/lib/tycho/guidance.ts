// the numbers behind the strip of the guidance figure (src/components/GuidanceStrip.astro, src/data/guidance.json,
// written by scripts/research/export-scenes.mjs), which follows the flight of the network with refinement: where the
// flight stands at a time on the scene's clock, which query of the network is the latest, how far its pulse through
// the drawn network has come, and the shapes of the plot of the switching function

// a curve of the switching function: [days since the departure, value] in the order of time
export type Curve = [number, number][];

export interface Guidance {
  // the length of the scene's clock in seconds
  duration: number;
  // [seconds on the clock, days since the departure]
  clock: [number, number][];
  // the scene's toggles in their order, each a guidance method
  methods: Method[];
  // the days between which the engine is out, and the second on the clock at which the guidance takes over
  outage: { from: number; to: number };
  handover: number;
  queries: { at: number; day: number }[];
  arrival: { at: number; day: number };
  // the flight of the network with refinement, from the handover to its arrival
  flown: Curve;
  // the plan the spacecraft was on before the outage
  nominal: Curve;
  facts: { outageDays: number; tolerance: number };
}

export interface Method {
  id: string;
  label: string;
  // whether the method's flight is shown at the start: in the data as the scene's file has it, from methodsOf as the
  // page has it (STARTS_WITH)
  on: boolean;
  // how far from the target orbit the method ends, and whether that is within the tolerance
  error: number;
  arrives: boolean;
  // for a method that arrives: the fuel it adds, in percent of the nominal plan's fuel, when it arrives, and how
  // much of its fuel it has burned by each day of its flight, from 0 to 1
  fuel?: number;
  arrival?: { at: number; day: number };
  burn?: Curve;
}

// the page shows the scene's methods but the network without refinement, and calls the one with it by this name
export const LEFT_OUT = ['network'];
const NAMES: Record<string, string> = { refined: 'Guidance network' };
// the methods whose flights the figure starts with: the two that arrive at the target orbit, the guidance network and
// the re-solve. the scene's file starts as the deck's slide does, with PD tracking in place of the re-solve
// (Jannik's choice for the page, Dec 2026)
export const STARTS_WITH = ['refined', 'resolve'];

// the methods of the page's tick boxes, in the scene's order, by the page's names, and ticked as the page starts
export function methodsOf(data: Pick<Guidance, 'methods'>): Method[] {
  return data.methods
    .filter(({ id }) => !LEFT_OUT.includes(id))
    .map((method) => ({ ...method, label: NAMES[method.id] ?? method.label, on: STARTS_WITH.includes(method.id) }));
}

// the layers of the drawn network, by their numbers of nodes: a sketch of "state in, costates out", not its true size
export const LAYERS = [3, 5, 5, 3];
// the seconds on the clock that a query lights the network: a little less than the time to the next query
export const PULSE = 0.4;

// the value at x of the piecewise linear function through the points, constant before the first and after the last
function interpolate(points: [number, number][], x: number): number {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i];
    if (x <= x1) {
      const [x0, y0] = points[i - 1];
      return x1 === x0 ? y1 : y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return points[points.length - 1][1];
}

// the days flown at a time on the clock
export const dayAt = (clock: Guidance['clock'], at: number) => interpolate(clock, at);

// the switching function of a curve at a day
export const valueAt = (curve: Curve, day: number) => interpolate(curve, day);

// how far the bar of a method's added fuel is filled at a day, from 0 to 1: the share of its fuel it has burned by
// then (nothing before its flight starts, all of it from its arrival on)
export function burnedAt(method: Pick<Method, 'burn'>, day: number): number {
  const { burn } = method;
  if (!burn || day <= burn[0][0]) return 0;
  return Math.min(1, Math.max(0, interpolate(burn, day)));
}

// the index of the latest query at a time on the clock, -1 before the first
export function queryAt(queries: Guidance['queries'], at: number): number {
  let latest = -1;
  queries.forEach((query, k) => {
    if (query.at <= at) latest = k;
  });
  return latest;
}

// how far the pulse of the latest query has come, from 0 to 1, or null when no query is being answered
export function pulseAt(queries: Guidance['queries'], at: number, length = PULSE): number | null {
  const k = queryAt(queries, at);
  if (k < 0) return null;
  const phase = (at - queries[k].at) / length;
  return phase < 1 ? phase : null;
}

// how bright a place of the network is, from 0 to 1, as the pulse passes from its inputs to its outputs. `place`
// counts the layers 0, 1, 2, ... and the edges between two layers 0.5, 1.5, ...; the outputs stay lit until the
// pulse ends
export function glow(phase: number | null, place: number, layers = LAYERS.length): number {
  if (phase === null) return 0;
  const last = layers - 1;
  // the pulse reaches the outputs at 0.7 of its length and rests there
  const front = (Math.min(phase, 0.7) / 0.7) * last;
  const reach = 0.9;
  const near = Math.max(0, 1 - Math.abs(front - place) / reach);
  const fade = phase > 0.85 ? (1 - phase) / 0.15 : 1;
  return Number((near * near * (3 - 2 * near) * fade).toFixed(3));
}

// what the plot spans: across, the days up to the end of its longer curve, the nominal plan's (the scene's clock
// runs on for the slower methods, which the plot does not show); and from the lowest to the highest switching
// function of its curves, with some room. zero is within, but not in the middle: the flight is mostly above it
export interface Scales {
  days: number;
  top: number;
  bottom: number;
}

export function scales(data: Pick<Guidance, 'flown' | 'nominal'>): Scales {
  const curves = [data.flown, data.nominal];
  const values = curves.flatMap((curve) => curve.map(([, value]) => value));
  const [low, high] = [Math.min(0, ...values), Math.max(0, ...values)];
  const room = 0.1 * (high - low);
  return { days: Math.max(...curves.map((curve) => curve[curve.length - 1][0])), top: high + room, bottom: low - room };
}

// where a value is in the plot, from 0 at its top to 1 at its bottom
export const depth = ({ top, bottom }: Scales, value: number) => (top - value) / (top - bottom);

type Point = (day: number, value: number) => [number, number];
const text = ([x, y]: [number, number]) => `${x.toFixed(1)},${y.toFixed(1)}`;

// a curve as the path of an SVG polyline
export function line(curve: Curve, point: Point): string {
  return curve.map(([day, value], i) => `${i === 0 ? 'M' : 'L'}${text(point(day, value))}`).join('');
}

// the stretches of days on which the curve is positive, i.e. the engine fires: [from, to], cut where it crosses zero
export function burns(curve: Curve): [number, number][] {
  const spans: [number, number][] = [];
  let from: number | null = curve[0][1] > 0 ? curve[0][0] : null;
  for (let i = 1; i < curve.length; i++) {
    const [d0, v0] = curve[i - 1];
    const [d1, v1] = curve[i];
    if (v0 > 0 === v1 > 0) continue;
    const zero = d0 + (v0 / (v0 - v1)) * (d1 - d0);
    if (from === null) from = zero;
    else {
      spans.push([from, zero]);
      from = null;
    }
  }
  if (from !== null) spans.push([from, curve[curve.length - 1][0]]);
  return spans;
}

// the region between the curve and zero where the curve is positive, as the path of SVG polygons
export function area(curve: Curve, point: Point): string {
  return burns(curve)
    .map(([from, to]) => {
      const inside = curve.filter(([day]) => day >= from && day <= to);
      const top = [[from, 0], ...inside, [to, 0]] as Curve;
      return `${line(top, point)}Z`;
    })
    .join('');
}
