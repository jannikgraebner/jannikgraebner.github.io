import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import sharp from 'sharp';

const assets = new URL('../../src/assets/', import.meta.url);

// the home page places the circle from portrait-cutout.json over portrait-cutout.webp (node scripts/images/portrait.mjs
// writes both), so the two must describe the same picture
test('the portrait cutout and its circle belong together', async () => {
  const circle = JSON.parse(await readFile(new URL('portrait-cutout.json', assets), 'utf8'));
  const meta = await sharp(new URL('portrait-cutout.webp', assets).pathname).metadata();
  assert.equal(meta.width, circle.width);
  assert.equal(meta.height, circle.height);
  assert.ok(meta.hasAlpha, 'the cutout has no transparency');
  // the circle lies within the picture, below its top (where the hair rises above it)
  assert.ok(circle.cx - circle.r >= 0 && circle.cx + circle.r <= circle.width);
  assert.ok(circle.cy - circle.r > 0 && circle.cy + circle.r <= circle.height);
});
