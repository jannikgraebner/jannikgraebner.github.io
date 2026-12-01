// the slider of a scene as the page presents it (the `slider` of the scene's spec, ./scenes.ts): the names of its two
// ends beside it, in place of the scene's label for it, and one pass through its steps when the figure comes into
// view, so that a visitor sees that the figure changes and what changes it. the pass waits while the figure is out of
// view, ends for good once the visitor touches the figure, and does not start for one who prefers reduced motion

// for the viewer's shadow root (./figure.ts adopts it): the slider between the two names, which the figure gives the
// viewer as --end-first and --end-last, shrinking on a narrow screen. the scene's label stays the slider's name for
// a screen reader
export const sliderCss = `
  :host([data-ends]) .root.lean > header .vars,
  :host([data-ends]) .root.lean > header .field { flex: 1; justify-content: center; min-width: 0; }
  :host([data-ends]) .root.lean > header input[type='range'] { flex: 0 1 420px; width: auto; min-width: 0; }
  :host([data-ends]) .root.lean > header .field .k {
    position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap;
  }
  :host([data-ends]) .root.lean > header .field::before { content: var(--end-first); }
  :host([data-ends]) .root.lean > header .field::after { content: var(--end-last); }
  :host([data-ends]) .root.lean > header .field::before,
  :host([data-ends]) .root.lean > header .field::after {
    flex: none; color: var(--color-muted); font-size: 13px; white-space: nowrap;
  }
`;

const rangeOf = (viewer: HTMLElement) => viewer.shadowRoot?.querySelector<HTMLInputElement>('header input[type="range"]') ?? null;

export function nameEnds(viewer: HTMLElement, [first, last]: [string, string]): void {
  viewer.dataset.ends = '';
  viewer.style.setProperty('--end-first', JSON.stringify(first));
  viewer.style.setProperty('--end-last', JSON.stringify(last));
}

// the slider's next value on the way to its last step, or null where it has arrived
export function nextStep(value: number, max: number, step: number): number | null {
  return value >= max ? null : Math.min(max, value + (step > 0 ? step : 1));
}

// holds the scene's clock at the slider's share of its range, of `seconds`, now and whenever the slider moves or the
// viewer loads the scene anew (the figure's "tycho:load"): the scene then changes with the slider what it keys on its
// clock, e.g. fades one picture into another. seeking also pauses the clock, which has nothing to play
export function clockFollows(box: HTMLElement, viewer: HTMLElement & { seek(seconds: number): void }, seconds: number): void {
  const follow = () => {
    const input = rangeOf(viewer);
    if (!input) return;
    const [min, max] = [Number(input.min), Number(input.max)];
    viewer.seek(max > min ? ((Number(input.value) - min) / (max - min)) * seconds : 0);
  };
  // the slider's events, a visitor's and the pass's alike, reach the viewer's shadow root after the viewer has heard them
  viewer.shadowRoot?.addEventListener('input', follow);
  box.addEventListener('tycho:load', follow);
  follow();
}

// what counts as the visitor taking over: a press or a key on the figure
const TAKEOVER = ['pointerdown', 'keydown'] as const;
// the share of the figure that is in view before the pass starts, and the pause before its first step
const IN_VIEW = 0.6;
const LEAD = 700;

// steps the viewer's slider from where it is to its last step, in about `seconds` for the whole range, once
export function sweepOnce(box: HTMLElement, viewer: HTMLElement, seconds: number): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let timer = 0;
  let visible = false;
  let over = false;

  const end = () => {
    over = true;
    clearTimeout(timer);
    observer.disconnect();
    for (const type of TAKEOVER) box.removeEventListener(type, end, true);
  };

  const step = () => {
    timer = 0;
    const input = rangeOf(viewer);
    if (over || !visible || !input) return;
    const [min, max, by] = [Number(input.min), Number(input.max), Number(input.step)];
    const next = nextStep(Number(input.value), max, by);
    if (next === null) return end();
    input.value = String(next);
    // the viewer listens to the slider as it does to a visitor's hand
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    if (next >= max) return end();
    const steps = Math.max(1, Math.round((max - min) / (by > 0 ? by : 1)));
    timer = window.setTimeout(step, (seconds * 1000) / steps);
  };

  const observer = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !timer && !over) timer = window.setTimeout(step, LEAD);
    },
    { threshold: IN_VIEW },
  );
  for (const type of TAKEOVER) box.addEventListener(type, end, true);
  observer.observe(box);
}
