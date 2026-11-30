import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MU, closed, jacobi, lagrange, lyapunov, step } from './cr3bp.ts';
import { ribbon, tubes } from './drawings.ts';

const H = 0.004;

test('L1 and L2 of the Earth-Moon system lie where the literature puts them', () => {
  assert.ok(Math.abs(lagrange(1) - 0.83692) < 1e-4);
  assert.ok(Math.abs(lagrange(2) - 1.15568) < 1e-4);
});

test('a corrected Lyapunov orbit closes after one period', () => {
  for (const [n, A] of [
    [1, 0.016],
    [1, 0.0313],
    [2, 0.0408],
  ]) {
    const orbit = lyapunov(n, A, H);
    assert.ok(orbit, `no orbit at L${n}, A = ${A}`);
    const whole = closed(orbit);
    // the mirrored half ends where the orbit began
    const last = whole.times.length - 1;
    assert.ok(Math.hypot(whole.pts[2 * last] - orbit.s[0], whole.pts[2 * last + 1] - orbit.s[1]) < 1e-9);
    // and flying the state for the period returns it close to its start (the orbit is unstable, so loosely)
    const s = Float64Array.from(orbit.s);
    for (let t = 0; t < whole.T - 1e-9; ) t += step(s, Math.min(H, whole.T - t));
    assert.ok(Math.hypot(s[0] - orbit.s[0], s[1] - orbit.s[1]) < 1e-4, `L${n} orbit does not close`);
  }
});

test('the integrator keeps the Jacobi constant along a flight past the Moon', () => {
  const orbit = lyapunov(1, 0.0313, H);
  const s = Float64Array.from(orbit.s);
  s[4] += 1e-5;
  const c0 = jacobi(s);
  for (let t = 0; t < 8; ) t += step(s, H);
  assert.ok(Math.abs(jacobi(s) - c0) < 1e-7);
});

test('each stable flight is the mirror of an unstable one, in time reversed', () => {
  const lines = tubes(1, 0.0313, 4, 1);
  assert.equal(lines[0].kind, 'orbit');
  for (let i = 1; i < lines.length; i += 2) {
    const [u, s] = [lines[i], lines[i + 1]];
    assert.equal(u.kind, 'unstable');
    assert.equal(s.kind, 'stable');
    const n = u.times.length;
    assert.equal(s.times.length, n);
    assert.equal(s.pts[0], u.pts[2 * (n - 1)]);
    assert.equal(s.pts[1], -u.pts[2 * (n - 1) + 1]);
    assert.equal(s.times[0], 0);
  }
});

test('the ribbon leaves the L1 orbit toward the Earth and passes around it', () => {
  const lines = ribbon(0.016, 12, 3);
  const xL = lagrange(1);
  const flights = lines.filter((line) => line.kind === 'unstable');
  assert.equal(flights.length, 12);
  for (const flight of flights) {
    assert.ok(Math.abs(flight.pts[0] - xL) < 0.03, 'a flight starts away from the orbit');
    let west = Infinity;
    for (let i = 0; i < flight.times.length; i += 1) west = Math.min(west, flight.pts[2 * i]);
    assert.ok(west < -MU - 0.3, 'a flight does not reach past the Earth');
  }
});
