// run with `node --test` (Node 22.18 or newer strips the types of spirals.ts on import)
import test from 'node:test';
import assert from 'node:assert/strict';
import { COAST, R_EXTENT, SAMPLE, TRAIL_TURNS, accelFor, advance, advanceScene, createScene, onSpiral, seeded, step } from './spirals.ts';

// a craft at angle 0 moving counterclockwise, on the spiral of its thrust (a circular orbit without)
function circular(r, { raise = true, accel = 0, rStop = Infinity } = {}) {
  return { ...onSpiral(r, 0, 1, raise, accel), raise, accel, rStop, phase: 'thrust', coastLeft: COAST, trail: [], swept: 0, t: 0, sinceSample: 0 };
}

test('without thrust a circular orbit keeps its radius over a full period', () => {
  const craft = circular(1.5);
  craft.phase = 'coast';
  craft.coastLeft = Infinity;
  const period = 2 * Math.PI * 1.5 ** 1.5;
  for (let t = 0; t < period; t += 0.02) step(craft, 0.02);
  assert.ok(Math.abs(Math.hypot(craft.x, craft.y) - 1.5) < 1e-6);
});

test('a raising spiral grows steadily and sweeps the revolutions it was given', () => {
  const rIn = 1.2;
  const rOut = 2.6;
  const craft = circular(rIn, { raise: true, accel: accelFor(rIn, rOut, 4), rStop: rOut });
  let r = rIn;
  while (craft.phase === 'thrust') {
    advance(craft, 0.02);
    const radius = Math.hypot(craft.x, craft.y);
    // the osculating radius wobbles a little around the mean spiral, never back by more than that
    assert.ok(radius > r - 0.01, `radius fell from ${r} to ${radius}`);
    r = Math.max(r, radius);
  }
  const revolutions = craft.swept / (2 * Math.PI);
  assert.ok(Math.abs(revolutions - 4) < 0.2, `swept ${revolutions} revolutions`);
});

test('after the cutoff a spiral coasts on a nearly circular orbit near its final radius', () => {
  // after the cutoff the craft swings past its final radius by about twice the thrust over gravity
  // there (5 percent at the outer radius, about 1 at the inner one), plus a small residual
  for (const [r0, rStop, raise] of [
    [2.6, 1.2, false],
    [1.2, 2.6, true],
  ]) {
    const accel = 0.05 / 2.6 ** 2;
    const craft = circular(r0, { raise, accel, rStop });
    while (craft.phase === 'thrust') advance(craft, 0.02);
    const bound = rStop * (2 * accel * rStop ** 2 + 0.03);
    while (craft.phase === 'coast') {
      advance(craft, 0.02);
      const r = Math.hypot(craft.x, craft.y);
      assert.ok(Math.abs(r - rStop) < bound, `coasting at radius ${r}, bound ${rStop} +- ${bound}`);
    }
    assert.equal(craft.phase, 'gone');
  }
});

test('a scene keeps its crafts in the picture and its trails bounded', () => {
  const scene = createScene(3, seeded(7));
  for (let i = 0; i < 4000; i += 1) {
    advanceScene(scene, 0.05);
    assert.equal(scene.crafts.length, 3);
    for (const craft of scene.crafts) {
      const r = Math.hypot(craft.x, craft.y);
      assert.ok(r > 1 && r < R_EXTENT, `radius ${r}`);
      // the slowest orbit, at the largest radius, sets the most points that fit into the trail
      const slowest = 2 * Math.PI * R_EXTENT ** 1.5;
      assert.ok(craft.trail.length <= (TRAIL_TURNS * slowest) / SAMPLE + 2);
      if (craft.trail.length > 1) assert.ok(craft.swept - craft.trail[0].swept <= TRAIL_TURNS * 2 * Math.PI + 0.1);
    }
  }
});
