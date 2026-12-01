// moves the strip of the guidance figure (src/components/GuidanceStrip.astro) with the clock of the figure's viewer:
// while the figure is in view, it reads the viewer's time on every frame and, when the time has changed, draws the
// flight of the guidance network up to there (the flown part of its switching function, the spacecraft on it, and the
// queries so far), lights the network if a query is being answered, says where the flight stands, and fills the bars
// of the added fuel as their methods burn it. it follows the viewer whether it plays, is paused, or is scrubbed
import raw from '../../data/guidance.json';
import { burnedAt, dayAt, depth, glow, LAYERS, methodsOf, pulseAt, queryAt, scales, valueAt, type Guidance } from './guidance';

const data = raw as unknown as Guidance;
const scale = scales(data);
const { days } = scale;
const percent = (share: number) => `${(share * 100).toFixed(2)}%`;
// the width of the plot's SVG in its own units (GuidanceStrip.astro)
const WIDTH = 1000;

export function mountGuidanceStrip(strip: HTMLElement) {
  const box = strip.closest<HTMLElement>('.tycho-box');
  const reveal = strip.querySelector<SVGRectElement>('[data-reveal]');
  const craft = strip.querySelector<HTMLElement>('[data-craft]');
  const net = strip.querySelector<SVGSVGElement>('[data-net]');
  const queryNote = strip.querySelector<HTMLElement>('[data-query-note]');
  const daysNote = strip.querySelector<HTMLElement>('[data-days-note]');
  if (!box || !reveal || !craft || !net || !queryNote || !daysNote) return;
  const marks = [...strip.querySelectorAll<HTMLElement>('[data-mark]')];
  const { outage, arrival } = data;
  // the bar of each method that arrives, with the second on the clock at which it does
  const fuels = methodsOf(data).flatMap((method) => {
    const bar = strip.querySelector<HTMLElement>(`[data-fuel="${method.id}"]`);
    return bar && method.arrival ? [{ bar, method, at: method.arrival.at }] : [];
  });

  const draw = (at: number) => {
    const now = dayAt(data.clock, at);
    const latest = queryAt(data.queries, at);
    const arrived = at >= arrival.at;
    // the flight of the network starts where the outage ends and stops on its arrival, while the clock runs on
    const day = Math.min(Math.max(now, outage.to), arrival.day);

    reveal.setAttribute('width', (((day - outage.to) / days) * WIDTH).toFixed(1));
    craft.classList.toggle('on', latest >= 0);
    craft.style.left = percent(day / days);
    craft.style.top = percent(depth(scale, valueAt(data.flown, day)));
    marks.forEach((mark, k) => mark.classList.toggle('on', k <= latest));
    for (const fuel of fuels) {
      fuel.bar.style.setProperty('--fill', burnedAt(fuel.method, now).toFixed(4));
      fuel.bar.classList.toggle('on', at >= fuel.at);
    }

    const phase = pulseAt(data.queries, at);
    LAYERS.forEach((_, layer) => {
      net.style.setProperty(`--glow-${layer}`, String(glow(phase, layer)));
      if (layer < LAYERS.length - 1) net.style.setProperty(`--flow-${layer}`, String(glow(phase, layer + 0.5)));
    });

    const out = latest < 0 && now >= outage.from;
    queryNote.textContent = arrived ? `${data.queries.length} queries` : latest >= 0 ? `query ${latest + 1}` : out ? 'engine out' : '';
    daysNote.textContent = arrived ? `arrived after ${arrival.day.toFixed(1)} days` : `day ${now.toFixed(1)}`;
  };

  let shown = NaN;
  let frame = 0;
  let visible = false;
  const tick = () => {
    frame = visible ? requestAnimationFrame(tick) : 0;
    const at = (box.querySelector('tycho-viewer') as (HTMLElement & { time?: number }) | null)?.time;
    if (typeof at !== 'number' || at === shown) return;
    shown = at;
    draw(at);
  };
  draw(0);
  new IntersectionObserver((entries) => {
    visible = entries.some((entry) => entry.isIntersecting);
    if (visible && !frame) frame = requestAnimationFrame(tick);
  }).observe(box);
}
