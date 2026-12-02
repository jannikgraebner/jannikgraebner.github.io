import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { contrast } from './colors.ts';
import { LEFT_OUT, methodsOf } from './guidance.ts';
import {
  adapt,
  BESIDE,
  BACKGROUND,
  colorsOf,
  LINE_CONTRAST,
  MIN_TEXT,
  NARROW,
  recolor,
  resize,
  scaleOf,
  imageOf,
  specs,
  textScale,
  tokensOf,
  variantOf,
} from './scenes.ts';

const scene = (id) => JSON.parse(readFileSync(new URL(`../../../public/research/${id}.tys`, import.meta.url), 'utf8'));
const guidance = JSON.parse(readFileSync(new URL('../../data/guidance.json', import.meta.url), 'utf8'));

// the panel ids at the leaves of a layout tree
const leaves = (node) => (node.kind === 'panel' ? [node.id] : [...leaves(node.a), ...leaves(node.b)]);

test('resize scales sizes, label offsets, and line widths, but not data units or text parts', () => {
  const node = {
    overlays: [{ size: 20, at: [0.5, 0.1] }],
    views: {
      v: {
        camera: { keys: [{ width: 2, center: [0, 0] }] },
        layers: [
          { kind: 'track', width: 2, head: { size: 10 } },
          { kind: 'label', size: 40, offset: [4, -8], text: [{ clock: 'value', offset: 2.5 }] },
        ],
      },
    },
    clock: { keys: [[0, 0], [10, 300]] },
  };
  resize(node, 0.5, 0.75);
  assert.equal(node.overlays[0].size, 10);
  assert.deepEqual(node.overlays[0].at, [0.5, 0.1]);
  assert.equal(node.views.v.camera.keys[0].width, 2);
  assert.equal(node.views.v.layers[0].width, 1.5);
  assert.equal(node.views.v.layers[0].head.size, 5);
  assert.equal(node.views.v.layers[1].size, 20);
  assert.deepEqual(node.views.v.layers[1].offset, [2, -4]);
  assert.equal(node.views.v.layers[1].text[0].offset, 2.5);
  assert.deepEqual(node.clock.keys, [[0, 0], [10, 300]]);
});

test('texts shrink with the figure down to MIN_TEXT px, with their offsets and markers, but never grow', () => {
  assert.equal(textScale(40, 0.5), 0.5);
  assert.equal(textScale(16, 0.5), MIN_TEXT / 16);
  assert.equal(textScale(8, 0.5), 1);
  const node = {
    overlays: [
      { kind: 'legend', size: 16, entries: [{ label: 'a', marker: { size: 12 }, line: { width: 2 } }] },
      { kind: 'text', size: 8 },
    ],
    views: {
      v: {
        layers: [
          { kind: 'label', size: 20, offset: [0, 10] },
          { kind: 'axes', size: 16 },
          { kind: 'body', body: 'moon', size: 16 },
          { kind: 'track', head: { size: 16 } },
        ],
      },
    },
  };
  resize(node, 0.5, 0.7);
  const [legend, small] = node.overlays;
  assert.equal(legend.size, MIN_TEXT);
  assert.equal(legend.entries[0].marker.size, 12 * (MIN_TEXT / 16));
  assert.equal(legend.entries[0].line.width, 1.4);
  assert.equal(small.size, 8);
  const [label, axes, body, track] = node.views.v.layers;
  assert.equal(label.size, MIN_TEXT);
  assert.deepEqual(label.offset, [0, 5]);
  assert.equal(axes.size, MIN_TEXT);
  assert.equal(body.size, 8);
  assert.equal(track.head.size, 8);
});

test('the bodies of the reverse diffusion keep the sizes of its spec at any width', () => {
  for (const width of [288, 343, 704]) {
    const adapted = JSON.parse(adapt('reverse-diffusion', scene('reverse-diffusion'), width, 'light'));
    const bodies = adapted.views.synodic.layers.filter((layer) => layer.kind === 'body');
    assert.deepEqual(Object.fromEntries(bodies.map((b) => [b.body, b.size])), specs['reverse-diffusion'].bodies);
  }
});

test('recolor swaps listed colors in any case, in objects and lists', () => {
  const node = { color: '#1F4E79', layers: [{ edge: '#333333' }], palette: ['#1f4e79', '#ffffff'] };
  recolor(node, { '#1f4e79': '#86b6e8', '#333333': '#c4c4c4' });
  assert.deepEqual(node, { color: '#86b6e8', layers: [{ edge: '#c4c4c4' }], palette: ['#86b6e8', '#ffffff'] });
});

test('the variant switches at NARROW and the scale stays within its bounds', () => {
  assert.equal(variantOf(NARROW - 1), 'narrow');
  assert.equal(variantOf(NARROW), 'wide');
  assert.equal(scaleOf('guidance', 1280), 1);
  assert.equal(scaleOf('guidance', 2560), 1);
  assert.equal(scaleOf('guidance', 960), 0.75);
  assert.equal(scaleOf('guidance', 100), 0.5);
});

// the viewer rejects a layout that leaves out a panel of the state, or shows one the state lacks (rule 2.8)
for (const id of Object.keys(specs)) {
  for (const width of [343, 640, 704]) {
    test(`${id} at ${width} px lays out exactly the panels of its state`, () => {
      const adapted = JSON.parse(adapt(id, scene(id), width, 'light'));
      assert.deepEqual(leaves(adapted.initial.layout).sort(), Object.keys(adapted.initial.panels).sort());
    });
  }
}

test('the guidance scene shows the flights alone, with room for the page\'s own parts', () => {
  const source = scene('guidance');
  const wide = JSON.parse(adapt('guidance', source, 704, 'light', pages.light));
  const narrow = JSON.parse(adapt('guidance', source, 343, 'light', pages.light));
  for (const made of [wide, narrow]) {
    assert.deepEqual(Object.keys(made.views), ['flights']);
    assert.deepEqual(made.initial.layout, { kind: 'panel', id: 'flights' });
    // the page has its own tick boxes, legend, and clock
    assert.deepEqual(made.overlays, []);
    // a toggle per method of the page, in the page's order: the viewer's checkboxes are handed the ticks by their place
    const toggles = made.controls.filter((control) => control.kind === 'toggle').map((control) => control.variable);
    assert.deepEqual(toggles, methodsOf(guidance).map((method) => method.id));
    assert.deepEqual(Object.keys(made.variables), toggles);
    // and the scene starts with the flights whose boxes start ticked
    for (const method of methodsOf(guidance)) assert.equal(made.variables[method.id].default, method.on);
    // nothing of a method the page leaves out is drawn, or would ask for its variable
    for (const layer of made.views.flights.layers) assert.ok(!LEFT_OUT.includes(layer.visible?.var));
  }
  // the lower part of the stage is left to the page, and on a wide figure the right of it too
  const { strip } = specs.guidance;
  assert.ok(wide.views.flights.margin.bottom >= strip.wide && wide.views.flights.margin.right >= BESIDE);
  assert.ok(narrow.views.flights.margin.bottom >= strip.narrow && narrow.views.flights.margin.right < 0.05);
});

test('the guidance scene takes the page\'s colors, one per method, and the page\'s parts the scene\'s', () => {
  for (const [theme, palette] of Object.entries(pages)) {
    const colors = colorsOf('guidance', theme, palette);
    const text = adapt('guidance', scene('guidance'), 704, theme, palette);
    const { tokens, swatches } = specs.guidance;
    for (const was of [...Object.keys(tokens), ...Object.keys(specs.guidance.colors[theme])]) {
      assert.ok(!text.includes(was), `${was} is left in the scene on the ${theme} page`);
      assert.ok(colors[was]);
    }
    for (const [name, was] of Object.entries(swatches)) assert.ok(colors[was], `no color for --scene-${name}`);
    // each method of the page has its swatch, and no two the same color
    const methods = methodsOf(guidance).map((method) => colors[swatches[method.id]]);
    assert.ok(methods.every(Boolean));
    assert.equal(new Set(methods).size, methods.length);
  }
});

// the page's colors as ./palette.ts reads them from global.css
const pages = {
  light: { '--color-bg': '#fbfaf7', '--color-line': '#e0ddd5', '--color-muted': '#6e727c', '--manifold-stable': '#0e6b6f', '--manifold-unstable': '#936149' },
  dark: { '--color-bg': '#111317', '--color-line': '#2c3038', '--color-muted': '#8d929c', '--manifold-stable': '#0e6b6f', '--manifold-unstable': '#dcac8b' },
};

test('the reverse diffusion takes its line colors from the page, readable on its background', () => {
  // every scene names colors of the page, and reads the page's background with them
  for (const id of Object.keys(specs)) assert.ok(tokensOf(id).includes(BACKGROUND), id);
  for (const [theme, palette] of Object.entries(pages)) {
    for (const token of tokensOf('reverse-diffusion')) assert.ok(palette[token], `the test's page lacks ${token}`);
    const colors = colorsOf('reverse-diffusion', theme, palette);
    const adapted = JSON.parse(adapt('reverse-diffusion', scene('reverse-diffusion'), 704, theme, palette));
    const lines = Object.fromEntries(
      adapted.views.synodic.layers.filter((layer) => layer.kind === 'track' && layer.color).map((l) => [l.sets.set, l.color]),
    );
    for (const [was, token] of Object.entries(specs['reverse-diffusion'].tokens)) {
      assert.ok(contrast(colors[was], palette[BACKGROUND]) >= LINE_CONTRAST, `${token} on the ${theme} page`);
      assert.ok(!JSON.stringify(adapted).includes(was), `${was} is left in the scene`);
    }
    assert.equal(lines.manifold, colors['#ff8c00']);
    assert.equal(lines.halo, palette['--manifold-unstable']);
    assert.equal(lines.gto, palette['--color-muted']);
  }
  // the teal of the manifolds is too dark for a line on the dark page: it is lightened there, and kept on the light one
  assert.equal(colorsOf('reverse-diffusion', 'light', pages.light)['#ff8c00'], '#0e6b6f');
  assert.notEqual(colorsOf('reverse-diffusion', 'dark', pages.dark)['#ff8c00'], '#0e6b6f');
});

test('without the page, the reverse diffusion keeps its lines, with the softer red and the dimmed spiral', () => {
  const source = scene('reverse-diffusion');
  const adapted = JSON.parse(adapt('reverse-diffusion', source, 704, 'dark'));
  const text = JSON.stringify(adapted);
  for (const color of Object.keys(specs['reverse-diffusion'].tokens)) assert.ok(text.includes(color), color);
  assert.ok(!text.includes('#ff0000') && !text.includes('#ff4d4d'), 'the scene\'s red is left');
  const spiral = (s) => s.views.synodic.layers.find((layer) => layer.sets?.set === 'gto');
  assert.ok(spiral(adapted).opacity < spiral(source).opacity);
  // the same short title over the samples at any width
  for (const width of [343, 704]) {
    const titles = JSON.parse(adapt('reverse-diffusion', source, width, 'dark')).overlays.map((overlay) => overlay.text);
    assert.deepEqual(titles.slice(0, 2), ['Synodic frame', 'Costate distribution']);
  }
});

test('the reverse diffusion says what counts down, frames its trajectory, and names its axes without numbers', () => {
  const source = scene('reverse-diffusion');
  const widths = { 343: 'narrow', 704: 'wide' };
  const cameras = {};
  for (const [width, variant] of Object.entries(widths)) {
    const adapted = JSON.parse(adapt('reverse-diffusion', source, Number(width), 'light'));
    const [, , counter] = adapted.overlays;
    assert.equal(counter.text[0], 'Diffusion step n = ');
    assert.deepEqual(counter.text.slice(1), source.overlays[2].text.slice(1));

    const { synodic, pca } = adapted.views;
    cameras[variant] = synodic.camera;
    assert.equal(synodic.camera.kind, 'plane');
    // the window is smaller than the scene's own, which holds every trajectory, and holds the manifold and the Moon
    const [{ width: across, center }] = synodic.camera.keys;
    assert.ok(across < 2.2 && across > 1.6, `${variant}: ${across}`);
    assert.ok(center[0] - across / 2 < -0.541 && center[0] + across / 2 > 1.02, `${variant}: the manifold or the Moon is cut`);

    const names = pca.layers.filter((layer) => layer.kind === 'label').map((layer) => layer.text);
    assert.deepEqual(names, ['PC1', 'PC2', 'PC3']);
  }
  // the panel is wider than high on a phone: more of the frame across, so that the manifold fits in height
  assert.ok(cameras.narrow.keys[0].width > cameras.wide.keys[0].width);
});

test('the labels of the reverse diffusion come and go one by one, within the scene\'s time', () => {
  const source = scene('reverse-diffusion');
  const adapted = JSON.parse(adapt('reverse-diffusion', source, 704, 'dark'));
  const labels = adapted.views.synodic.layers.filter((layer) => layer.kind === 'label');
  assert.deepEqual(
    labels.map((label) => label.text),
    ['GTO spiral', 'Halo orbit', 'Stable manifold', 'Sampled trajectory'],
  );
  let before = -Infinity;
  for (const label of labels) {
    const keys = label.opacity.keys;
    assert.deepEqual(keys.map(([, value]) => value), [0, 1, 1, 0], label.text);
    assert.ok(keys.every(([at], i) => i === 0 || at > keys[i - 1][0]), `${label.text}: its times do not rise`);
    assert.ok(keys[0][0] >= 0 && keys.at(-1)[0] <= source.clock.seconds, `${label.text}: not within the scene`);
    // each starts after the one before it has started, and no more than two show at once
    assert.ok(keys[0][0] > before, label.text);
    before = keys[0][0];
    assert.equal(label.at.point.length, 3);
  }
  for (let i = 2; i < labels.length; i++) {
    assert.ok(labels[i].opacity.keys[0][0] >= labels[i - 2].opacity.keys.at(-1)[0], `${labels[i].text} overlaps two`);
  }
  // none is left in the scene's still, which has no texts (./stills.ts)
});

test('the homotopy takes the page\'s colors: its orbits, its samples, and the example in the soft red', () => {
  const source = scene('homotopy');
  for (const [theme, palette] of Object.entries(pages)) {
    for (const token of tokensOf('homotopy')) assert.ok(palette[token], `the test's page lacks ${token}`);
    const colors = colorsOf('homotopy', theme, palette);
    const adapted = JSON.parse(adapt('homotopy', source, 704, theme, palette));
    const text = JSON.stringify(adapted);
    for (const was of ['#c07a3a', '#5468ff', '#9a9a9a', '#ec8714', '#6a6aff']) {
      assert.ok(JSON.stringify(source).includes(was), `the scene no longer has ${was}`);
      assert.ok(!text.includes(was), `${was} is left in the scene on the ${theme} page`);
      if (colors[was] !== '#ffffff') assert.ok(contrast(colors[was], palette[BACKGROUND]) >= LINE_CONTRAST, was);
    }
    const line = (set) => adapted.views.transfer.layers.find((layer) => layer.sets?.set === set).color;
    // the orbit the transfer reaches is the orange of the target orbits in the other figures
    assert.equal(line('target-dro'), palette['--manifold-unstable']);
    assert.equal(line('initial-dro'), colors['#c07a3a']);
    // a line and its entry in the legend have the same color
    const [, , transferLegend, samplesLegend] = adapted.overlays;
    assert.deepEqual(transferLegend.entries.map((entry) => entry.line.color), [line('initial-dro'), line('target-dro')]);
    const marker = (set) => adapted.views.objectives.layers.find((layer) => layer.sets?.set === set).marker.color;
    assert.deepEqual(samplesLegend.entries.map((entry) => entry.marker.color), [marker('samples'), marker('picks'), marker('pareto')]);
  }
});

test('the homotopy says in words what its slider, its axes, and its panels show', () => {
  const { ends, sweep } = specs.homotopy.slider;
  assert.deepEqual(ends, ['Jupiter–Europa', 'Saturn–Titan']);
  assert.ok(sweep > 3 && sweep < 12, 'the pass through the slider is neither a flicker nor a wait');
  const source = scene('homotopy');
  // the scene's own label stays the slider's name for a screen reader
  assert.match(source.controls[0].label, /^Homotopy parameter/);
  for (const width of [343, 704]) {
    const adapted = JSON.parse(adapt('homotopy', source, width, 'light'));
    const [transferTitle, samplesTitle, transferLegend, samplesLegend] = adapted.overlays;
    assert.equal(transferTitle.text, 'Example transfer');
    assert.equal(samplesTitle.text, 'Feasible samples at this step');
    assert.deepEqual(transferLegend.entries.map((entry) => entry.label), ['Initial DRO', 'Target DRO']);
    assert.deepEqual(samplesLegend.entries.map((entry) => entry.label), ['Feasible solutions', 'Example transfer', 'Pareto optimal solutions']);
    const titles = adapted.views.objectives.layers
      .filter((layer) => layer.kind === 'label' && !/^\d+$/.test(layer.text))
      .map((layer) => [layer.text].flat().map((part) => (typeof part === 'string' ? part : part.sub)).join(''));
    assert.deepEqual(titles.sort(), ['Fuel use \u0394\u{1d45a} [kg]', 'Time of flight \u{1d70f}s [TU]']);
    assert.equal(adapted.controls[0].label, source.controls[0].label);
  }
});

test('the homotopy\'s moon is Europa, with Titan fading in over it along the clock that the slider holds', () => {
  const source = scene('homotopy');
  assert.equal(source.bodies, undefined, 'the scene now has bodies of its own');
  const { clock } = specs.homotopy.slider;
  assert.ok(clock > 0);
  for (const width of [343, 704]) {
    const adapted = JSON.parse(adapt('homotopy', source, width, 'dark'));
    assert.equal(adapted.clock.seconds, clock);
    const { layers } = adapted.views.transfer;
    assert.ok(!layers.some((layer) => layer.sets?.set === 'secondary'), 'the moon\'s dot is still drawn');
    const [europa, titan] = layers.filter((layer) => layer.kind === 'body');
    assert.deepEqual([europa.body, titan.body], ['europa', 'titan']);
    // Titan is drawn over Europa, and both where the dot was: before the points of departure and arrival
    assert.equal(layers.indexOf(titan), layers.indexOf(europa) + 1);
    assert.ok(layers.indexOf(titan) < layers.findIndex((layer) => layer.kind === 'label'));
    for (const body of [europa, titan]) {
      assert.equal(body.size, specs.homotopy.bodies[body.body]);
      assert.deepEqual(adapted.bodies[body.body], { frame: 'rot', position: [0, 0, 0], image: imageOf(body.body) });
      const times = body.opacity.keys.map(([at]) => at);
      assert.deepEqual([times[0], times.at(-1)], [0, clock], 'the fade is not over the whole clock');
    }
    // at the first step Europa alone, at the last Titan alone
    assert.deepEqual([europa.opacity.keys[0][1], titan.opacity.keys[0][1]], [1, 0]);
    assert.deepEqual([europa.opacity.keys.at(-1)[1], titan.opacity.keys.at(-1)[1]], [0, 1]);
  }
});

// stacked, the transfer's panel is flatter than the slide's, and the scene's own window let the orbits run under the
// title and the legend
test('on a phone the homotopy\'s orbits fit between the title and the legend', () => {
  const source = scene('homotopy');
  for (const width of [320, 343, 453, 639]) {
    const adapted = JSON.parse(adapt('homotopy', source, width, 'light'));
    const { camera, margin } = adapted.views.transfer;
    const [key] = camera.keys;
    const stage = width * specs.homotopy.ratio.narrow;
    const panel = { width, height: stage * adapted.initial.layout.ratio };
    const perUnit = (panel.width * (1 - margin.left - margin.right)) / key.width;
    // the initial DRO at h = 0 is about 0.29 of the frame's units high and 0.15 wide
    assert.ok(0.29 * perUnit <= panel.height * (1 - margin.top - margin.bottom) + 0.5, `too high at ${width} px`);
    assert.ok(0.15 * perUnit <= panel.width * (1 - margin.left - margin.right), `too wide at ${width} px`);
    assert.deepEqual(key.center, [0, 0]);
  }
});

test('beside the plot the homotopy\'s orbits fill the height between the title and the legend', () => {
  const source = scene('homotopy');
  assert.ok(specs.homotopy.ratio.wide > 0.4, 'the figure is no higher than the slide');
  for (const width of [640, 704, 1240]) {
    const adapted = JSON.parse(adapt('homotopy', source, width, 'light'));
    const { camera, margin } = adapted.views.transfer;
    const [key] = camera.keys;
    const panel = { width: width * adapted.initial.layout.ratio, height: width * specs.homotopy.ratio.wide };
    const perUnit = (panel.width * (1 - margin.left - margin.right)) / key.width;
    const room = panel.height * (1 - margin.top - margin.bottom);
    // the initial DRO at h = 0, about 0.29 of the frame's units high, takes most of the room and no more
    assert.ok(0.29 * perUnit <= room + 0.5, `too high at ${width} px`);
    assert.ok(0.29 * perUnit >= 0.9 * room, `smaller than it could be at ${width} px`);
    // and it is larger than the scene's own window drew it
    assert.ok(key.width < source.views.transfer.camera.keys[0].width);
    // right of the middle, for the texts at the top left
    assert.ok(key.center[0] < 0);
  }
});

test('adapt leaves the source scene as it was', () => {
  const source = scene('reverse-diffusion');
  const before = JSON.stringify(source);
  adapt('reverse-diffusion', source, 343, 'dark');
  assert.equal(JSON.stringify(source), before);
});
