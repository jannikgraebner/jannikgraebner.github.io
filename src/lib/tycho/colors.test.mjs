import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrast, readable } from './colors.ts';
import { hexOf } from './palette.ts';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

test('contrast is from 1 to 21, in either order', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21);
  assert.equal(contrast('#ffffff', '#000000'), 21);
  assert.equal(contrast('#0e6b6f', '#0e6b6f'), 1);
});

test('a color that reads on the background stays as it is', () => {
  assert.equal(readable('#0E6B6F', '#fbfaf7', 4.5), '#0e6b6f');
  assert.equal(readable('#dcac8b', '#111317', 4.5), '#dcac8b');
});

test('a color too close to the background is lightened on a dark page and darkened on a light one, in its hue', () => {
  const lighter = readable('#0e6b6f', '#111317', 4.5);
  assert.ok(contrast(lighter, '#111317') >= 4.5);
  assert.ok(contrast(lighter, '#111317') < 5, 'lightened further than it takes');
  const [r, g, b] = rgb(lighter);
  // still a teal: green and blue close to each other, and red far below them
  assert.ok(Math.abs(g - b) < 12 && r < g - 60, lighter);

  const darker = readable('#dcac8b', '#fbfaf7', 4.5);
  assert.ok(contrast(darker, '#fbfaf7') >= 4.5);
  const [dr, dg, db] = rgb(darker);
  assert.ok(dr > dg && dg > db, darker);
});

test('a computed color is read as #rrggbb', () => {
  assert.equal(hexOf('rgb(14, 107, 111)'), '#0e6b6f');
  assert.equal(hexOf('rgba(251, 250, 247, 0.5)'), '#fbfaf7');
  assert.equal(hexOf('rgb(17 19 23 / 0.5)'), '#111317');
  assert.equal(hexOf('color(srgb 0.1 0.2 0.3)'), null);
});
