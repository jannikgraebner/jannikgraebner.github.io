import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';
import { picture } from '../backdrop.ts';
import { RATIOS } from './bodies.ts';
import { specs } from './scenes.ts';
import { stills } from './stills.ts';

const pub = new URL('../../../public', import.meta.url).pathname;

// the viewer draws a body's picture without smoothing, so the page gives it one of exactly the pixels the body is
// drawn at (node scripts/images/bodies.mjs writes them)
test('each body with a size in a spec or a still has its picture at every ratio, at exactly that size', async () => {
  const sized = [...Object.entries(specs), ...Object.entries(stills)].filter(([, { bodies }]) => bodies);
  assert.ok(sized.length > 0);
  for (const [id, { bodies }] of sized) {
    for (const [name, size] of Object.entries(bodies)) {
      assert.ok(Number.isInteger(size), `${id}: the size of ${name} is not a whole number`);
      for (const ratio of RATIOS) {
        const file = pub + picture(name, size * ratio);
        const meta = await sharp(file).metadata();
        assert.equal(meta.format, 'webp', file);
        assert.equal(meta.width, size * ratio, file);
        assert.equal(meta.height, size * ratio, file);
        assert.ok(meta.hasAlpha, `${file} has no transparency`);
      }
    }
  }
});
