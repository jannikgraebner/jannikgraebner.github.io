import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { contrast } from './colors.ts';
import {
  adapt,
  BACKGROUND,
  colorsOf,
  LINE_CONTRAST,
  MIN_TEXT,
  NARROW,
  recolor,
  resize,
  scaleOf,
  specs,
  textScale,
  tokensOf,
  variantOf,
} from './scenes.ts';

const scene = (id) => JSON.parse(readFileSync(new URL(`../../../public/research/${id}.tys`, import.meta.url), 'utf8'));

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

test('the guidance scene is recolored on the dark page only', () => {
  const light = adapt('guidance', scene('guidance'), 960, 'light');
  const dark = adapt('guidance', scene('guidance'), 960, 'dark');
  assert.match(light, /#1f4e79/);
  assert.doesNotMatch(dark, /#1f4e79/);
  assert.match(dark, /#86b6e8/);
});

// the page's colors as ./palette.ts reads them from global.css
const pages = {
  light: { '--color-bg': '#fbfaf7', '--color-muted': '#6e727c', '--manifold-stable': '#0e6b6f', '--manifold-unstable': '#936149' },
  dark: { '--color-bg': '#111317', '--color-muted': '#8d929c', '--manifold-stable': '#0e6b6f', '--manifold-unstable': '#dcac8b' },
};

test('the reverse diffusion takes its line colors from the page, readable on its background', () => {
  // a scene whose spec names no color of the page reads none
  assert.deepEqual(tokensOf('homotopy'), []);
  assert.ok(tokensOf('reverse-diffusion').includes(BACKGROUND));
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

test('adapt leaves the source scene as it was', () => {
  const source = scene('reverse-diffusion');
  const before = JSON.stringify(source);
  adapt('reverse-diffusion', source, 343, 'dark');
  assert.equal(JSON.stringify(source), before);
});
