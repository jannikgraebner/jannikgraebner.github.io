import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { adapt, MIN_TEXT, NARROW, recolor, resize, scaleOf, specs, textScale, variantOf } from './scenes.ts';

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

test('adapt leaves the source scene as it was', () => {
  const source = scene('reverse-diffusion');
  const before = JSON.stringify(source);
  adapt('reverse-diffusion', source, 343, 'dark');
  assert.equal(JSON.stringify(source), before);
});
