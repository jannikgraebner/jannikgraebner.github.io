import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';
import { BODIES, DENSITIES, picture } from './backdrop.ts';

const pub = new URL('../../public', import.meta.url).pathname;

// the background draws each picture pixel for pixel, so it must be stored at exactly that size
// (node scripts/images/bodies.mjs writes them)
test('each body has its picture at every density, at exactly that many times its size', async () => {
  for (const { name, size } of BODIES) {
    for (const density of DENSITIES) {
      const file = pub + picture(name, size * density);
      const meta = await sharp(file).metadata();
      assert.equal(meta.format, 'webp', file);
      assert.equal(meta.width, size * density, file);
      assert.equal(meta.height, size * density, file);
      assert.ok(meta.hasAlpha, `${file} has no transparency`);
    }
  }
});
